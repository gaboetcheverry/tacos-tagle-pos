import { ChefHat, Clock, FileText, FolderOpen, PlusCircle, X } from 'lucide-react';
import type { Order, PrintDocMode } from '../../types/pos';

interface OpenTabsModalProps {
  orders: Order[];
  onClose: () => void;
  onSelectOrder: (order: Order) => void;
  onPrintDocument: (order: Order, mode: PrintDocMode) => void;
}

export function OpenTabsModal({
  orders,
  onClose,
  onSelectOrder,
  onPrintDocument,
}: OpenTabsModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-4 bg-zinc-950 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="font-bold text-sm text-white">Cuentas Abiertas ({orders.length})</h3>
              <p className="text-xs text-zinc-400">
                Mesas o clientes con consumo pendiente de pago
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3">
          {orders.length === 0 ? (
            <div className="py-12 text-center text-zinc-500 text-sm">
              No hay cuentas abiertas en este momento.
            </div>
          ) : (
            orders.map((order) => {
              const mins = Math.max(
                0,
                Math.floor((Date.now() - new Date(order.created_at + 'Z').getTime()) / 60000)
              );
              return (
                <div
                  key={order.id}
                  className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono-num font-black text-white">
                        #{String(order.ticket_number).padStart(3, '0')}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-red-950 text-red-300 border border-red-900/60 font-semibold">
                        {order.order_type}
                        {order.table_number ? ` · Mesa ${order.table_number}` : ''}
                      </span>
                      {order.customer_name && (
                        <span className="text-xs text-zinc-300 font-medium">
                          {order.customer_name}
                        </span>
                      )}
                      <span className="text-xs text-zinc-500 flex items-center gap-1 font-mono-num">
                        <Clock className="w-3 h-3" />
                        {mins}m
                      </span>
                    </div>

                    <p className="text-xs text-zinc-400 line-clamp-2">
                      {order.items.map((i) => `${i.qty}x ${i.name}`).join(', ')}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                    <span className="font-mono-num text-lg font-black text-amber-400 mr-2">
                      ${order.total.toFixed(2)}
                    </span>

                    <button
                      type="button"
                      onClick={() => onPrintDocument(order, 'comanda')}
                      title="Imprimir Comanda"
                      className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-amber-400 cursor-pointer"
                    >
                      <ChefHat className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrintDocument(order, 'cuenta')}
                      title="Imprimir Pre-cuenta"
                      className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-sky-400 cursor-pointer"
                    >
                      <FileText className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectOrder(order);
                        onClose();
                      }}
                      className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4" />
                      Abrir / Cobrar
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
