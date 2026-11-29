import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Flame, Printer, RefreshCw, UtensilsCrossed } from 'lucide-react';
import { api } from '../../api/client';
import type { Order, OrderStatus, PrintDocMode } from '../../types/pos';

interface KitchenDisplayProps {
  onPrintDocument: (order: Order, mode: PrintDocMode) => void;
}

export function KitchenDisplay({ onPrintDocument }: KitchenDisplayProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = async () => {
    try {
      const data = await api.getKitchenOrders();
      setOrders(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
    const id = setInterval(loadOrders, 5000);
    return () => clearInterval(id);
  }, []);

  const handleStatus = async (id: number, status: OrderStatus) => {
    await api.updateOrderStatus(id, status);
    await loadOrders();
  };

  const getElapsedMinutes = (createdAt: string) => {
    const diff = Date.now() - new Date(createdAt + 'Z').getTime();
    return Math.max(0, Math.floor(diff / 60000));
  };

  return (
    <div className="flex-1 p-6 overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            <Flame className="w-6 h-6 text-red-500" />
            Monitor de Cocina (KDS)
          </h2>
          <p className="text-sm text-zinc-400">
            Órdenes activas en parrilla y barra · Actualización automática cada 5s
          </p>
        </div>
        <button
          onClick={loadOrders}
          className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-sm font-semibold text-zinc-200 flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Actualizar
        </button>
      </div>

      {loading ? (
        <p className="text-zinc-400 text-sm">Cargando comandas...</p>
      ) : orders.length === 0 ? (
        <div className="h-72 rounded-2xl border border-dashed border-zinc-800 flex flex-col items-center justify-center text-zinc-500">
          <UtensilsCrossed className="w-12 h-12 mb-3 opacity-30" />
          <p className="font-semibold text-zinc-300">No hay órdenes pendientes en cocina</p>
          <p className="text-xs mt-1">Las nuevas ventas aparecerán aquí automáticamente</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {orders.map((order) => {
            const mins = getElapsedMinutes(order.created_at);
            const isReady = order.status === 'Listo';
            const isUrgent = !isReady && mins >= 12;

            return (
              <div
                key={order.id}
                className={`rounded-2xl border flex flex-col overflow-hidden bg-zinc-900/90 ${
                  isReady
                    ? 'border-emerald-600/70'
                    : isUrgent
                    ? 'border-red-500 ring-1 ring-red-500/40'
                    : 'border-zinc-800'
                }`}
              >
                <div
                  className={`px-4 py-3 flex items-center justify-between ${
                    isReady
                      ? 'bg-emerald-950/60'
                      : isUrgent
                      ? 'bg-red-950/70'
                      : 'bg-zinc-950'
                  }`}
                >
                  <div>
                    <span className="font-mono-num font-black text-lg text-white">
                      #{String(order.ticket_number).padStart(3, '0')}
                    </span>
                    <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-200 font-semibold">
                      {order.order_type}
                      {order.table_number ? ` · Mesa ${order.table_number}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-mono-num text-amber-400 font-bold">
                    <Clock className="w-3.5 h-3.5" />
                    {mins}m
                  </div>
                </div>

                {order.customer_name && (
                  <div className="px-4 py-1.5 bg-zinc-950/50 border-b border-zinc-800 text-xs text-zinc-400">
                    Cliente: <span className="text-zinc-200 font-medium">{order.customer_name}</span>
                  </div>
                )}

                <div className="p-4 flex-1 space-y-2.5">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="border-b border-zinc-800/70 pb-2 last:border-0 last:pb-0">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono-num font-black text-amber-400 text-base">
                          {item.qty}x
                        </span>
                        <span className="font-bold text-sm text-zinc-100">{item.name}</span>
                      </div>
                      {item.modifiers && item.modifiers.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1 pl-6">
                          {item.modifiers.map((m) => (
                            <span
                              key={m}
                              className="text-[11px] px-1.5 py-0.5 rounded bg-red-950/70 text-red-300 border border-red-900/50"
                            >
                              {m}
                            </span>
                          ))}
                        </div>
                      )}
                      {item.notes && (
                        <p className="text-xs text-amber-300 italic pl-6 mt-1">
                          Nota: {item.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="p-3 bg-zinc-950 border-t border-zinc-800 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onPrintDocument(order, 'comanda')}
                    title="Imprimir Comanda"
                    className="px-3 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer transition flex items-center justify-center"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                  {order.status === 'Preparando' ? (
                    <button
                      onClick={() => handleStatus(order.id, 'Listo')}
                      className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-sm cursor-pointer transition"
                    >
                      Marcar Listo
                    </button>
                  ) : (
                    <button
                      onClick={() => handleStatus(order.id, 'Entregado')}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Entregar Orden
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
