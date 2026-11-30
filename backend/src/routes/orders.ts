import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { getSettingsMap } from '../db/database.js';
import { logAudit } from '../db/audit.js';
import {
  requireAdmin,
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import {
  printKitchenComanda,
  printPreBill,
  printTicket,
  type TicketItem,
} from '../services/printer.js';

interface OrderRow {
  id: number;
  ticket_number: number;
  order_type: string;
  table_number: string;
  customer_name: string;
  customer_phone: string;
  items: string;
  subtotal: number;
  discount: number;
  total: number;
  payment_method: string;
  cash_received: number;
  change_given: number;
  status: string;
  cashier_name: string;
  notes: string;
  created_at: string;
}

function getLocalDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function orderRoutes(db: DatabaseSync) {
  const router = Router();
  const authOnly = requireAuth(db);
  const adminOnly = requireAdmin(db);

  router.post('/', authOnly, async (req: AuthenticatedRequest, res) => {
    const {
      items,
      orderType = 'Aquí',
      tableNumber = '',
      customerName = '',
      customerPhone = '',
      discount = 0,
      paymentMethod = 'Efectivo',
      cashReceived = 0,
      notes = '',
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'La orden debe tener al menos un producto' });
      return;
    }

    // Recalculate prices and totals from authoritative DB product catalog
    const productStmt = db.prepare('SELECT id, name, price, cost, available FROM products WHERE id = ?');
    const verifiedItems: Array<TicketItem & { id?: number; cost?: number }> = [];
    for (const rawItem of items) {
      const qty = Math.max(1, Math.floor(Number(rawItem.qty || 1)));
      const dbProd = rawItem.id
        ? (productStmt.get(Number(rawItem.id)) as
            | { id: number; name: string; price: number; cost: number; available: number }
            | undefined)
        : undefined;

      if (!dbProd) {
        res.status(400).json({ error: `Producto inválido o inexistente (ID ${rawItem.id})` });
        return;
      }

      verifiedItems.push({
        id: dbProd.id,
        name: dbProd.name,
        qty,
        price: dbProd.price,
        cost: dbProd.cost,
        subtotal: dbProd.price * qty,
        modifiers: Array.isArray(rawItem.modifiers) ? rawItem.modifiers : [],
        notes: String(rawItem.notes || ''),
      });
    }

    const today = getLocalDateStr();
    const lastTicket = db
      .prepare(
        `SELECT MAX(ticket_number) as maxTicket FROM orders
         WHERE date(created_at, 'localtime') = ?`
      )
      .get(today) as { maxTicket: number | null };

    const ticketNumber = (lastTicket?.maxTicket || 0) + 1;
    const computedSubtotal = verifiedItems.reduce((s, i) => s + i.subtotal, 0);
    const safeDiscount = Math.min(computedSubtotal, Math.max(0, Number(discount || 0)));
    const computedTotal = Math.max(0, computedSubtotal - safeDiscount);
    const safeCashReceived =
      paymentMethod === 'Efectivo' ? Math.max(0, Number(cashReceived || computedTotal)) : 0;
    const safeChangeGiven =
      paymentMethod === 'Efectivo' ? Math.max(0, safeCashReceived - computedTotal) : 0;
    const cashierName = req.user?.name || 'Caja Principal';

    db.exec('BEGIN');
    let insertedId: number | bigint;
    try {
      const result = db
        .prepare(
          `INSERT INTO orders (
            ticket_number, order_type, table_number, customer_name, customer_phone,
            items, subtotal, discount, total, payment_method, cash_received, change_given,
            status, cashier_name, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Preparando', ?, ?)`
        )
        .run(
          ticketNumber,
          orderType,
          tableNumber,
          customerName,
          customerPhone,
          JSON.stringify(verifiedItems),
          computedSubtotal,
          safeDiscount,
          computedTotal,
          paymentMethod,
          safeCashReceived,
          safeChangeGiven,
          cashierName,
          notes
        );

      insertedId = result.lastInsertRowid;

      // Update tracked stock if applicable
      for (const item of verifiedItems) {
        if (item.id) {
          db.prepare(
            `UPDATE products
             SET stock = MAX(0, stock - ?)
             WHERE id = ? AND track_stock = 1`
          ).run(Number(item.qty || 1), Number(item.id));
        }
      }

      // Update open cash register totals
      const openRegister = db
        .prepare(`SELECT id FROM cash_register WHERE status = 'open' ORDER BY id DESC LIMIT 1`)
        .get() as { id: number } | undefined;

      if (openRegister) {
        const cashDelta = paymentMethod === 'Efectivo' ? computedTotal : 0;
        const cardDelta = paymentMethod === 'Tarjeta' ? computedTotal : 0;
        const transferDelta = paymentMethod === 'Transferencia' ? computedTotal : 0;

        db.prepare(
          `UPDATE cash_register
           SET sales_total = sales_total + ?,
               cash_sales = cash_sales + ?,
               card_sales = card_sales + ?,
               transfer_sales = transfer_sales + ?
           WHERE id = ?`
        ).run(computedTotal, cashDelta, cardDelta, transferDelta, openRegister.id);
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const createdOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(insertedId) as unknown as OrderRow;

    logAudit(db, {
      userId: req.user?.id,
      userName: cashierName,
      userRole: req.user?.role,
      action: 'ORDER_CREATED',
      details: `Ticket #${ticketNumber} (${orderType}) Total $${computedTotal.toFixed(2)} [${paymentMethod}]`,
      ip: req.ip,
    });

    // Non-blocking thermal print attempt
    const settings = getSettingsMap(db);
    const printResult = await printTicket(
      {
        ticketNumber,
        orderType,
        tableNumber,
        customerName,
        items: verifiedItems,
        subtotal: computedSubtotal,
        discount: safeDiscount,
        total: computedTotal,
        paymentMethod,
        cashReceived: safeCashReceived,
        changeGiven: safeChangeGiven,
        businessName: settings.business_name,
        address: settings.address,
        phone: settings.phone,
        footer: settings.ticket_footer,
      },
      {
        enabled: settings.printer_enabled === 'true',
        ip: settings.printer_ip || '192.168.1.100',
        port: Number(settings.printer_port || 9100),
      }
    );

    res.status(201).json({
      ...createdOrder,
      items: JSON.parse(createdOrder.items),
      printResult,
    });
  });

  router.get('/today', authOnly, (req: AuthenticatedRequest, res) => {
    const today = getLocalDateStr();
    const rows = db
      .prepare(
        `SELECT * FROM orders
         WHERE date(created_at, 'localtime') = ?
         ORDER BY id DESC`
      )
      .all(today) as unknown as OrderRow[];

    const isAdmin = req.user?.role === 'admin';
    res.json(
      rows.map((r) => ({
        ...r,
        customer_phone:
          !isAdmin && r.customer_phone && r.customer_phone.length > 4
            ? `${'*'.repeat(r.customer_phone.length - 4)}${r.customer_phone.slice(-4)}`
            : r.customer_phone,
        items: JSON.parse(r.items),
      }))
    );
  });

  router.get('/kitchen', authOnly, (_req, res) => {
    const today = getLocalDateStr();
    const rows = db
      .prepare(
        `SELECT * FROM orders
         WHERE date(created_at, 'localtime') = ?
           AND status IN ('Preparando', 'Listo')
         ORDER BY id ASC`
      )
      .all(today) as unknown as OrderRow[];

    res.json(
      rows.map((r) => ({
        ...r,
        items: JSON.parse(r.items),
      }))
    );
  });

  router.patch('/:id/status', authOnly, (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;
    const allowed = ['Preparando', 'Listo', 'Entregado', 'Cancelado'];
    if (!allowed.includes(status)) {
      res.status(400).json({ error: 'Estado inválido' });
      return;
    }

    if (status === 'Cancelado' && req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Solo un Administrador puede cancelar órdenes' });
      return;
    }

    const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as unknown as OrderRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Orden no encontrada' });
      return;
    }

    // If cancelling an order that wasn't cancelled, subtract from open register if applicable
    if (status === 'Cancelado' && existing.status !== 'Cancelado') {
      const openRegister = db
        .prepare(`SELECT id FROM cash_register WHERE status = 'open' ORDER BY id DESC LIMIT 1`)
        .get() as { id: number } | undefined;

      if (openRegister) {
        const cashDelta = existing.payment_method === 'Efectivo' ? existing.total : 0;
        const cardDelta = existing.payment_method === 'Tarjeta' ? existing.total : 0;
        const transferDelta = existing.payment_method === 'Transferencia' ? existing.total : 0;

        db.prepare(
          `UPDATE cash_register
           SET sales_total = MAX(0, sales_total - ?),
               cash_sales = MAX(0, cash_sales - ?),
               card_sales = MAX(0, card_sales - ?),
               transfer_sales = MAX(0, transfer_sales - ?)
           WHERE id = ?`
        ).run(existing.total, cashDelta, cardDelta, transferDelta, openRegister.id);
      }
    }

    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
    if (status === 'Cancelado') {
      logAudit(db, {
        userId: req.user?.id,
        userName: req.user?.name,
        userRole: req.user?.role,
        action: 'ORDER_CANCELLED',
        details: `Ticket #${existing.ticket_number} cancelado ($${existing.total.toFixed(2)})`,
        ip: req.ip,
      });
    }
    res.json({ id, status });
  });

  router.post('/:id/reprint', authOnly, async (req, res) => {
    const id = Number(req.params.id);
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as unknown as OrderRow | undefined;
    if (!order) {
      res.status(404).json({ error: 'Orden no encontrada' });
      return;
    }

    const settings = getSettingsMap(db);
    const printResult = await printTicket(
      {
        ticketNumber: order.ticket_number,
        orderType: order.order_type,
        tableNumber: order.table_number,
        customerName: order.customer_name,
        items: JSON.parse(order.items),
        subtotal: order.subtotal,
        discount: order.discount,
        total: order.total,
        paymentMethod: order.payment_method,
        cashReceived: order.cash_received,
        changeGiven: order.change_given,
        businessName: settings.business_name,
        address: settings.address,
        phone: settings.phone,
        footer: settings.ticket_footer,
      },
      {
        enabled: settings.printer_enabled === 'true',
        ip: settings.printer_ip || '192.168.1.100',
        port: Number(settings.printer_port || 9100),
      }
    );

    res.json(printResult);
  });

  router.post('/:id/print-comanda', authOnly, async (req, res) => {
    const id = Number(req.params.id);
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as unknown as OrderRow | undefined;
    if (!order) {
      res.status(404).json({ error: 'Orden no encontrada' });
      return;
    }

    const settings = getSettingsMap(db);
    const printResult = await printKitchenComanda(
      {
        ticketNumber: order.ticket_number,
        orderType: order.order_type,
        tableNumber: order.table_number,
        customerName: order.customer_name,
        items: JSON.parse(order.items),
        subtotal: order.subtotal,
        discount: order.discount,
        total: order.total,
      },
      {
        enabled: settings.printer_enabled === 'true',
        ip: settings.printer_ip || '192.168.1.100',
        port: Number(settings.printer_port || 9100),
      }
    );

    res.json(printResult);
  });

  router.post('/print-prebill', authOnly, async (req, res) => {
    const { items, orderType = 'Aquí', tableNumber = '', customerName = '', subtotal = 0, discount = 0, total = 0 } =
      req.body;
    const settings = getSettingsMap(db);
    const printResult = await printPreBill(
      {
        ticketNumber: 0,
        orderType,
        tableNumber,
        customerName,
        items: items || [],
        subtotal,
        discount,
        total,
        businessName: settings.business_name,
        address: settings.address,
        phone: settings.phone,
      },
      {
        enabled: settings.printer_enabled === 'true',
        ip: settings.printer_ip || '192.168.1.100',
        port: Number(settings.printer_port || 9100),
      }
    );

    res.json(printResult);
  });

  router.get('/stats', adminOnly, (_req, res) => {
    const today = getLocalDateStr();
    const rows = db
      .prepare(
        `SELECT * FROM orders
         WHERE date(created_at, 'localtime') = ? AND status != 'Cancelado'`
      )
      .all(today) as unknown as OrderRow[];

    const productsList = db
      .prepare('SELECT id, name, cost FROM products')
      .all() as Array<{ id: number; name: string; cost: number }>;
    const costById = new Map(productsList.map((p) => [p.id, Number(p.cost || 0)]));
    const costByName = new Map(productsList.map((p) => [p.name, Number(p.cost || 0)]));

    const withdrawalsRow = db
      .prepare(
        `SELECT COALESCE(SUM(amount), 0) as total
         FROM cash_movements
         WHERE type = 'retiro' AND date(created_at, 'localtime') = ?`
      )
      .get(today) as { total: number };

    const settings = getSettingsMap(db);
    const fixedDailyExpenses = Number(settings.daily_fixed_expenses || 0);
    const cashWithdrawals = Number(withdrawalsRow?.total || 0);

    let grossSales = 0;
    let totalDiscounts = 0;
    let totalSales = 0;
    let totalCost = 0;
    const totalOrders = rows.length;
    const byPayment: Record<string, number> = { Efectivo: 0, Tarjeta: 0, Transferencia: 0 };
    const byOrderType: Record<string, number> = { Aquí: 0, 'Para llevar': 0, Domicilio: 0 };
    const productMap: Record<
      string,
      { name: string; qty: number; revenue: number; cost: number; profit: number; marginPct: number }
    > = {};
    const hourlyMap: Record<string, number> = {};

    for (const order of rows) {
      grossSales += order.subtotal;
      totalDiscounts += order.discount;
      totalSales += order.total;
      byPayment[order.payment_method] = (byPayment[order.payment_method] || 0) + order.total;
      byOrderType[order.order_type] = (byOrderType[order.order_type] || 0) + 1;

      const hour = new Date(order.created_at + 'Z').getHours();
      const hourLabel = `${String(hour).padStart(2, '0')}:00`;
      hourlyMap[hourLabel] = (hourlyMap[hourLabel] || 0) + order.total;

      const items = JSON.parse(order.items) as Array<TicketItem & { id?: number; cost?: number }>;
      for (const item of items) {
        const unitCost =
          typeof item.cost === 'number'
            ? item.cost
            : (item.id ? costById.get(item.id) : undefined) ?? costByName.get(item.name) ?? 0;
        const itemCostTotal = unitCost * item.qty;
        totalCost += itemCostTotal;

        if (!productMap[item.name]) {
          productMap[item.name] = {
            name: item.name,
            qty: 0,
            revenue: 0,
            cost: 0,
            profit: 0,
            marginPct: 0,
          };
        }
        productMap[item.name].qty += item.qty;
        productMap[item.name].revenue += item.subtotal;
        productMap[item.name].cost += itemCostTotal;
      }
    }

    const topProducts = Object.values(productMap)
      .map((p) => {
        const profit = p.revenue - p.cost;
        const marginPct = p.revenue > 0 ? (profit / p.revenue) * 100 : 0;
        return { ...p, profit, marginPct };
      })
      .sort((a, b) => b.revenue - a.revenue);

    const grossProfit = totalSales - totalCost;
    const grossMarginPct = totalSales > 0 ? (grossProfit / totalSales) * 100 : 0;
    const totalExpenses = cashWithdrawals + fixedDailyExpenses;
    const netProfit = grossProfit - totalExpenses;
    const netMarginPct = totalSales > 0 ? (netProfit / totalSales) * 100 : 0;
    const avgTicket = totalOrders > 0 ? totalSales / totalOrders : 0;

    res.json({
      date: today,
      grossSales,
      totalDiscounts,
      totalSales,
      totalCost,
      grossProfit,
      grossMarginPct,
      cashWithdrawals,
      fixedDailyExpenses,
      totalExpenses,
      netProfit,
      netMarginPct,
      totalOrders,
      avgTicket,
      byPayment,
      byOrderType,
      topProducts,
      hourlySales: Object.entries(hourlyMap)
        .map(([hour, amount]) => ({ hour, amount }))
        .sort((a, b) => a.hour.localeCompare(b.hour)),
    });
  });

  return router;
}
