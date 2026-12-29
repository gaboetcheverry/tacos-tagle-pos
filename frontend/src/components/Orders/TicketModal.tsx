import { useState } from 'react';
import { Printer, X, CheckCircle2, AlertTriangle, ChefHat, Receipt, FileText } from 'lucide-react';
import { api } from '../../api/client';
import type { Order, PrintDocMode, SettingsMap } from '../../types/pos';

interface TicketModalProps {
  order: Order;
  settings: SettingsMap;
  initialMode?: PrintDocMode;
  onClose: () => void;
}

export function TicketModal({
  order,
  settings,
  initialMode = 'ticket',
  onClose,
}: TicketModalProps) {
  const [mode, setMode] = useState<PrintDocMode>(initialMode);
  const [thermalMsg, setThermalMsg] = useState<string>(order.printResult?.message || '');
  const [thermalOk, setThermalOk] = useState<boolean>(Boolean(order.printResult?.printed));

  const handleThermalPrint = async () => {
    try {
      let res: { printed: boolean; message: string };
      if (mode === 'comanda' && order.id > 0) {
        res = await api.printComanda(order.id);
      } else if (mode === 'cuenta') {
        res = await api.printPreBill({
          items: order.items,
          orderType: order.order_type,
          tableNumber: order.table_number,
          customerName: order.customer_name,
          subtotal: order.subtotal,
          discount: order.discount,
          total: order.total,
        });
      } else {
        res = await api.reprintOrder(order.id);
      }
      setThermalOk(res.printed);
      setThermalMsg(res.message);
    } catch (err) {
      setThermalOk(false);
      setThermalMsg(err instanceof Error ? err.message : 'Error al imprimir');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-4 py-3 border-b border-zinc-800 bg-zinc-950 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span className="font-bold text-sm text-zinc-100">
              {mode === 'cuenta'
                ? 'Recibo de Cuenta (Pre-cuenta)'
                : mode === 'comanda'
                ? `Comanda Cocina #${String(order.ticket_number).padStart(3, '0')}`
                : `Ticket #${String(order.ticket_number).padStart(3, '0')}`}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 gap-1.5 p-2.5 bg-zinc-950/70 border-b border-zinc-800">
          {order.id > 0 && (
            <button
              type="button"
              onClick={() => setMode('ticket')}
              className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                mode === 'ticket'
                  ? 'bg-red-600 text-white'
                  : 'bg-zinc-900 text-zinc-400 hover:text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              Ticket
            </button>
          )}
          <button
            type="button"
            onClick={() => setMode('comanda')}
            className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              mode === 'comanda'
                ? 'bg-amber-500 text-zinc-950'
                : 'bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            <ChefHat className="w-3.5 h-3.5" />
            Comanda
          </button>
          <button
            type="button"
            onClick={() => setMode('cuenta')}
            className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              mode === 'cuenta'
                ? 'bg-sky-600 text-white'
                : 'bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Cuenta
          </button>
        </div>

        {/* Thermal Status */}
        {thermalMsg && (
          <div
            className={`px-4 py-2 text-xs flex items-center gap-2 border-b ${
              thermalOk
                ? 'bg-emerald-950/50 text-emerald-300 border-emerald-900/50'
                : 'bg-amber-950/40 text-amber-300 border-amber-900/40'
            }`}
          >
            {!thermalOk && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
            <span>{thermalMsg}</span>
          </div>
        )}

        {/* 80mm Printable Preview */}
        <div className="p-4 overflow-y-auto bg-zinc-800/40 flex justify-center">
          <div
            id="printable-ticket"
            className="w-[300px] bg-white text-black p-4 rounded shadow-md font-mono text-xs leading-relaxed"
          >
            {mode === 'comanda' ? (
              <>
                <div className="text-center border-b-2 border-black pb-2 mb-2">
                  <p className="font-black text-base uppercase tracking-wider">COMANDA COCINA</p>
                  <p className="font-black text-lg">
                    #{order.ticket_number > 0 ? String(order.ticket_number).padStart(3, '0') : 'PRE'} ·{' '}
                    {order.order_type.toUpperCase()}
                  </p>
                  {order.table_number && (
                    <p className="font-black text-base mt-0.5">MESA: {order.table_number}</p>
                  )}
                  {order.customer_name && <p className="text-xs">Cliente: {order.customer_name}</p>}
                  <p className="text-[11px]">
                    {new Date(order.created_at ? order.created_at + 'Z' : Date.now()).toLocaleTimeString('es-MX')}
                  </p>
                </div>

                <div className="space-y-2.5">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="border-b border-dashed border-zinc-400 pb-2 last:border-0">
                      <p className="font-black text-sm">
                        {item.qty}x {item.name}
                      </p>
                      {item.modifiers && item.modifiers.length > 0 && (
                        <p className="text-xs font-bold pl-3">&gt;&gt; {item.modifiers.join(', ')}</p>
                      )}
                      {item.notes && (
                        <p className="text-xs font-bold pl-3 italic">** NOTA: {item.notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="text-center border-b border-dashed border-zinc-400 pb-2.5 mb-2.5">
                  <img
                    src="/images/logo.jpg"
                    alt={settings.business_name || 'Logo POS'}
                    className="w-16 h-16 mx-auto rounded-full object-cover mb-1.5"
                  />
                  <p className="font-black text-sm uppercase tracking-wide">
                    {settings.business_name || 'Sistema POS'}
                  </p>
                  {settings.address && <p className="text-[11px]">{settings.address}</p>}
                  {settings.phone && <p className="text-[11px]">Pedidos: {settings.phone}</p>}
                  {mode === 'cuenta' && (
                    <p className="font-black text-xs mt-1 border border-black py-0.5">
                      RECIBO DE CUENTA (POR COBRAR)
                    </p>
                  )}
                </div>

                <div className="border-b border-dashed border-zinc-400 pb-2 mb-2 text-[11px]">
                  <div className="flex justify-between font-bold">
                    <span>
                      {mode === 'cuenta'
                        ? 'PRE-CUENTA'
                        : `TICKET #${String(order.ticket_number).padStart(3, '0')}`}
                    </span>
                    <span>{order.order_type}</span>
                  </div>
                  {order.table_number && <p>Mesa: {order.table_number}</p>}
                  {order.customer_name && <p>Cliente: {order.customer_name}</p>}
                  <p>
                    {new Date(order.created_at ? order.created_at + 'Z' : Date.now()).toLocaleString('es-MX')}
                  </p>
                </div>

                <div className="space-y-1.5 border-b border-dashed border-zinc-400 pb-2 mb-2">
                  {order.items.map((item, idx) => (
                    <div key={idx}>
                      <div className="flex justify-between font-semibold">
                        <span>
                          {item.qty}x {item.name}
                        </span>
                        <span>${Number(item.subtotal).toFixed(2)}</span>
                      </div>
                      {item.modifiers && item.modifiers.length > 0 && (
                        <p className="text-[10px] text-zinc-700 pl-3">
                          [{item.modifiers.join(', ')}]
                        </p>
                      )}
                      {item.notes && (
                        <p className="text-[10px] text-zinc-700 pl-3 italic">Nota: {item.notes}</p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="space-y-0.5 text-[11px] border-b border-dashed border-zinc-400 pb-2 mb-2">
                  {order.discount > 0 && (
                    <>
                      <div className="flex justify-between">
                        <span>Subtotal:</span>
                        <span>${order.subtotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Descuento:</span>
                        <span>-${order.discount.toFixed(2)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between font-black text-sm pt-0.5">
                    <span>{mode === 'cuenta' ? 'TOTAL A PAGAR:' : 'TOTAL:'}</span>
                    <span>${order.total.toFixed(2)}</span>
                  </div>
                  {mode === 'ticket' && (
                    <>
                      <div className="flex justify-between pt-1">
                        <span>Pago ({order.payment_method}):</span>
                        <span>
                          $
                          {(order.payment_method === 'Efectivo'
                            ? order.cash_received
                            : order.total
                          ).toFixed(2)}
                        </span>
                      </div>
                      {order.payment_method === 'Efectivo' && (
                        <div className="flex justify-between font-bold">
                          <span>Cambio:</span>
                          <span>${order.change_given.toFixed(2)}</span>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="text-center text-[10px] pt-1">
                  <p className="font-semibold">
                    {mode === 'cuenta'
                      ? 'Este documento no es comprobante fiscal'
                      : settings.ticket_footer || '¡Tu antojo merece estar aquí!'}
                  </p>
                  <p className="mt-1">Gracias por su preferencia</p>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="p-3.5 border-t border-zinc-800 bg-zinc-950 flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Imprimir ({mode === 'comanda' ? 'Comanda' : mode === 'cuenta' ? 'Cuenta' : 'Ticket'})
          </button>
          {settings.printer_enabled === 'true' && (
            <button
              type="button"
              onClick={handleThermalPrint}
              className="px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs cursor-pointer"
            >
              Térmica
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold text-sm cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
