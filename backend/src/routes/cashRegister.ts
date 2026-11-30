import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { logAudit } from '../db/audit.js';
import { requireAdmin, requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

interface RegisterRow {
  id: number;
  opened_at: string;
  closed_at: string | null;
  initial_amount: number;
  final_amount: number | null;
  expected_amount: number;
  sales_total: number;
  cash_sales: number;
  card_sales: number;
  transfer_sales: number;
  difference: number;
  status: string;
  cashier_name: string;
  notes: string;
}

export function cashRegisterRoutes(db: DatabaseSync) {
  const router = Router();
  const authOnly = requireAuth(db);
  const adminOnly = requireAdmin(db);

  router.get('/current', authOnly, (_req, res) => {
    const current = db
      .prepare(`SELECT * FROM cash_register WHERE status = 'open' ORDER BY id DESC LIMIT 1`)
      .get() as unknown as RegisterRow | undefined;

    if (!current) {
      res.json({ register: null, movements: [], expectedCash: 0 });
      return;
    }

    const movements = db
      .prepare(`SELECT * FROM cash_movements WHERE register_id = ? ORDER BY id DESC`)
      .all(current.id) as Array<{ id: number; type: string; amount: number; reason: string; created_at: string }>;

    const ingresos = movements
      .filter((m) => m.type === 'ingreso')
      .reduce((sum, m) => sum + m.amount, 0);
    const retiros = movements
      .filter((m) => m.type === 'retiro')
      .reduce((sum, m) => sum + m.amount, 0);

    const expectedCash = current.initial_amount + current.cash_sales + ingresos - retiros;

    res.json({
      register: current,
      movements,
      ingresos,
      retiros,
      expectedCash,
    });
  });

  router.post('/open', adminOnly, (req: AuthenticatedRequest, res) => {
    const existing = db
      .prepare(`SELECT id FROM cash_register WHERE status = 'open' LIMIT 1`)
      .get();
    if (existing) {
      res.status(400).json({ error: 'Ya existe un turno de caja abierto' });
      return;
    }

    const { initialAmount = 0, cashierName = 'Caja Principal', notes = '' } = req.body;
    const result = db
      .prepare(
        `INSERT INTO cash_register (initial_amount, cashier_name, notes, status)
         VALUES (?, ?, ?, 'open')`
      )
      .run(Number(initialAmount || 0), cashierName, notes);

    logAudit(db, {
      userId: req.user?.id,
      userName: req.user?.name,
      userRole: req.user?.role,
      action: 'REGISTER_OPEN',
      details: `Fondo inicial $${Number(initialAmount || 0).toFixed(2)} (${cashierName})`,
      ip: req.ip,
    });

    const created = db.prepare('SELECT * FROM cash_register WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(created);
  });

  router.post('/movement', adminOnly, (req: AuthenticatedRequest, res) => {
    const current = db
      .prepare(`SELECT id FROM cash_register WHERE status = 'open' ORDER BY id DESC LIMIT 1`)
      .get() as { id: number } | undefined;

    if (!current) {
      res.status(400).json({ error: 'No hay caja abierta para registrar movimientos' });
      return;
    }

    const { type, amount, reason } = req.body;
    if (!['ingreso', 'retiro'].includes(type) || !amount || Number(amount) <= 0 || !reason) {
      res.status(400).json({ error: 'Tipo, monto positivo y motivo son requeridos' });
      return;
    }

    const result = db
      .prepare(`INSERT INTO cash_movements (register_id, type, amount, reason) VALUES (?, ?, ?, ?)`)
      .run(current.id, type, Number(amount), String(reason).trim());

    logAudit(db, {
      userId: req.user?.id,
      userName: req.user?.name,
      userRole: req.user?.role,
      action: type === 'retiro' ? 'CASH_WITHDRAWAL' : 'CASH_DEPOSIT',
      details: `$${Number(amount).toFixed(2)} — ${String(reason).trim()}`,
      ip: req.ip,
    });

    const created = db.prepare('SELECT * FROM cash_movements WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(created);
  });

  router.post('/close', adminOnly, (req: AuthenticatedRequest, res) => {
    const current = db
      .prepare(`SELECT * FROM cash_register WHERE status = 'open' ORDER BY id DESC LIMIT 1`)
      .get() as unknown as RegisterRow | undefined;

    if (!current) {
      res.status(400).json({ error: 'No hay caja abierta para cerrar' });
      return;
    }

    const { finalAmount = 0, notes = '' } = req.body;
    const movements = db
      .prepare(`SELECT type, amount FROM cash_movements WHERE register_id = ?`)
      .all(current.id) as Array<{ type: string; amount: number }>;

    const ingresos = movements.filter((m) => m.type === 'ingreso').reduce((s, m) => s + m.amount, 0);
    const retiros = movements.filter((m) => m.type === 'retiro').reduce((s, m) => s + m.amount, 0);
    const expectedAmount = current.initial_amount + current.cash_sales + ingresos - retiros;
    const counted = Number(finalAmount || 0);
    const difference = counted - expectedAmount;

    db.prepare(
      `UPDATE cash_register
       SET closed_at = CURRENT_TIMESTAMP,
           final_amount = ?,
           expected_amount = ?,
           difference = ?,
           notes = ?,
           status = 'closed'
       WHERE id = ?`
    ).run(counted, expectedAmount, difference, notes || current.notes, current.id);

    logAudit(db, {
      userId: req.user?.id,
      userName: req.user?.name,
      userRole: req.user?.role,
      action: 'REGISTER_CLOSE',
      details: `Contado $${counted.toFixed(2)} | Esperado $${expectedAmount.toFixed(2)} | Dif $${difference.toFixed(2)}`,
      ip: req.ip,
    });

    const closed = db.prepare('SELECT * FROM cash_register WHERE id = ?').get(current.id);
    res.json(closed);
  });

  router.get('/history', adminOnly, (_req, res) => {
    const rows = db
      .prepare(`SELECT * FROM cash_register ORDER BY id DESC LIMIT 20`)
      .all();
    res.json(rows);
  });

  return router;
}
