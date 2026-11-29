import { useEffect, useState } from 'react';
import { ChefHat, Eye, Printer, Receipt, RefreshCw, XCircle } from 'lucide-react';
import { api } from '../../api/client';
import type { Order, PrintDocMode } from '../../types/pos';

interface OrdersHistoryProps {
  onViewTicket: (order: Order, mode?: PrintDocMode) => void;
  requireAdmin: (action: () => void) => void;
}

export function OrdersHistory({ onViewTicket, requireAdmin }: OrdersHistoryProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.getTodayOrders();
      setOrders(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCancel = (id: number) => {
    requireAdmin(async () => {
      if (!confirm('¿Cancelar este pedido y descontarlo de la caja actual?')) return;
      await api.updateOrderStatus(id, 'Cancelado');
      await load();
    });
  };

  const filtered = orders.filter(
    (o) =>
      !filter.trim() ||
      String(o.ticket_number).includes(filter) ||
      (o.customer_name || '').toLowerCase().includes(filter.toLowerCase()) ||
      (o.table_number || '').toLowerCase().includes(filter.toLowerCase())
  );

  const statusBadge = (status: string) => {
    switch (status) {
      case 'Preparando':
        return 'bg-amber-950/70 text-amber-300 border-amber-800/60';
      case 'Listo':
        return 'bg-sky-950/70 text-sky-300 border-sky-800/60';
      case 'Entregado':
        return 'bg-emerald-950/70 text-emerald-300 border-emerald-800/60';
      case 'Cancelado':
        return 'bg-red-950/70 text-red-400 border-red-900/60';
      default:
        return 'bg-zinc-800 text-zinc-300 border-zinc-700';
    }
  };

  return (
    <div className="flex-1 p-6 overflow-y-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            <Receipt className="w-6 h-6 text-red-500" />
            Pedidos del Día
          </h2>
          <p className="text-sm text-zinc-400">
            Historial de tickets emitidos hoy · Reimpresión y cancelaciones
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Buscar # ticket, mesa, cliente..."
            className="px-3.5 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
          />
          <button
            onClick={load}
            className="px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-sm font-semibold text-zinc-200 flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-zinc-400 text-sm">Cargando pedidos...</p>
      ) : filtered.length === 0 ? (
        <div className="h-64 rounded-2xl border border-dashed border-zinc-800 flex flex-col items-center justify-center text-zinc-500">
          <Receipt className="w-10 h-10 mb-2 opacity-30" />
          <p className="text-sm">No hay pedidos registrados hoy</p>
        </div>
      ) : (
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-950 text-zinc-400 text-xs uppercase tracking-wider border-b border-zinc-800">
                <tr>
                  <th className="px-4 py-3">Ticket</th>
                  <th className="px-4 py-3">Hora</th>
                  <th className="px-4 py-3">Tipo / Mesa</th>
                  <th className="px-4 py-3">Productos</th>
                  <th className="px-4 py-3">Pago</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-zinc-800/30 transition">
                    <td className="px-4 py-3 font-mono-num font-bold text-white">
                      #{String(o.ticket_number).padStart(3, '0')}
                    </td>
                    <td className="px-4 py-3 text-zinc-400 text-xs font-mono-num">
                      {new Date(o.created_at + 'Z').toLocaleTimeString('es-MX', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="font-semibold text-zinc-200">{o.order_type}</span>
                      {o.table_number && (
                        <span className="text-zinc-400"> · Mesa {o.table_number}</span>
                      )}
                      {o.customer_name && (
                        <div className="text-zinc-400">{o.customer_name}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-300 max-w-xs truncate">
                      {o.items.map((i) => `${i.qty}x ${i.name}`).join(', ')}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-300">{o.payment_method}</td>
                    <td className="px-4 py-3 font-mono-num font-bold text-amber-400">
                      ${o.total.toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[11px] px-2.5 py-0.5 rounded-full border font-semibold ${statusBadge(
                          o.status
                        )}`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => onViewTicket(o, 'ticket')}
                          title="Ver / Imprimir Ticket"
                          className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onViewTicket(o, 'comanda')}
                          title="Ver / Imprimir Comanda"
                          className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-amber-400 cursor-pointer"
                        >
                          <ChefHat className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => api.reprintOrder(o.id)}
                          title="Enviar ticket a impresora térmica"
                          className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        {o.status !== 'Cancelado' && (
                          <button
                            onClick={() => handleCancel(o.id)}
                            title="Cancelar orden"
                            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-red-950 text-zinc-400 hover:text-red-400 cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
