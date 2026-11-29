import { useEffect, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Calculator,
  Lock,
  Unlock,
  Wallet,
} from 'lucide-react';
import { api } from '../../api/client';
import type { CashRegister, RegisterState } from '../../types/pos';

interface CashRegisterPanelProps {
  onStatusChange: () => void;
}

export function CashRegisterPanel({ onStatusChange }: CashRegisterPanelProps) {
  const [state, setState] = useState<RegisterState | null>(null);
  const [history, setHistory] = useState<CashRegister[]>([]);
  const [initialAmount, setInitialAmount] = useState('500');
  const [cashierName, setCashierName] = useState('Caja Principal');
  const [finalAmount, setFinalAmount] = useState('');
  const [closeNotes, setCloseNotes] = useState('');
  const [movType, setMovType] = useState<'ingreso' | 'retiro'>('retiro');
  const [movAmount, setMovAmount] = useState('');
  const [movReason, setMovReason] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [curr, hist] = await Promise.all([
        api.getCurrentRegister(),
        api.getRegisterHistory(),
      ]);
      setState(curr);
      setHistory(hist);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleOpen = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.openRegister(Number(initialAmount || 0), cashierName);
    await load();
    onStatusChange();
  };

  const handleClose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirm('¿Confirmas el cierre de caja de este turno?')) return;
    await api.closeRegister(Number(finalAmount || 0), closeNotes);
    setFinalAmount('');
    setCloseNotes('');
    await load();
    onStatusChange();
  };

  const handleMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movAmount || !movReason.trim()) return;
    await api.addCashMovement(movType, Number(movAmount), movReason);
    setMovAmount('');
    setMovReason('');
    await load();
  };

  if (loading) {
    return <div className="p-6 text-zinc-400 text-sm">Cargando estado de caja...</div>;
  }

  const reg = state?.register;

  return (
    <div className="flex-1 p-6 overflow-y-auto space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
          <Wallet className="w-6 h-6 text-amber-400" />
          Corte y Control de Caja
        </h2>
        <p className="text-sm text-zinc-400">
          Apertura de turno, movimientos de efectivo (entradas/salidas) y arqueo final
        </p>
      </div>

      {!reg ? (
        <form
          onSubmit={handleOpen}
          className="max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-amber-400 font-bold">
            <Lock className="w-5 h-5" />
            <span>Caja Cerrada — Abrir Turno</span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-1">
              Fondo inicial en efectivo ($)
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={initialAmount}
              onChange={(e) => setInitialAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-base font-mono-num text-white focus:outline-none focus:border-amber-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-1">
              Cajero / Responsable
            </label>
            <input
              type="text"
              value={cashierName}
              onChange={(e) => setCashierName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
              required
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Unlock className="w-4 h-4" />
            Abrir Caja
          </button>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Summary Cards */}
          <div className="lg:col-span-2 space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <p className="text-xs text-zinc-400">Fondo Inicial</p>
                <p className="font-mono-num text-xl font-bold text-white mt-1">
                  ${reg.initial_amount.toFixed(2)}
                </p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <p className="text-xs text-zinc-400">Ventas Totales</p>
                <p className="font-mono-num text-xl font-bold text-amber-400 mt-1">
                  ${reg.sales_total.toFixed(2)}
                </p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <p className="text-xs text-zinc-400">Efectivo Esperado</p>
                <p className="font-mono-num text-xl font-bold text-emerald-400 mt-1">
                  ${(state?.expectedCash || 0).toFixed(2)}
                </p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <p className="text-xs text-zinc-400">Tarjeta / Transf.</p>
                <p className="font-mono-num text-xl font-bold text-sky-400 mt-1">
                  ${(reg.card_sales + reg.transfer_sales).toFixed(2)}
                </p>
              </div>
            </div>

            {/* Movements */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
              <h3 className="font-bold text-white text-sm">
                Movimientos de Efectivo (Ingresos / Retiros)
              </h3>
              <form onSubmit={handleMovement} className="flex flex-col sm:flex-row gap-2">
                <select
                  value={movType}
                  onChange={(e) => setMovType(e.target.value as 'ingreso' | 'retiro')}
                  className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
                >
                  <option value="retiro">Retiro (Gasto / Proveedor)</option>
                  <option value="ingreso">Ingreso de efectivo</option>
                </select>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  placeholder="Monto $"
                  value={movAmount}
                  onChange={(e) => setMovAmount(e.target.value)}
                  className="w-32 px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm font-mono-num text-white"
                  required
                />
                <input
                  type="text"
                  placeholder="Motivo (ej. Compra de cilantro y limón)"
                  value={movReason}
                  onChange={(e) => setMovReason(e.target.value)}
                  className="flex-1 px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
                  required
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm cursor-pointer"
                >
                  Registrar
                </button>
              </form>

              <div className="space-y-2 max-h-52 overflow-y-auto">
                {state?.movements.length === 0 ? (
                  <p className="text-xs text-zinc-500">Sin movimientos registrados en este turno.</p>
                ) : (
                  state?.movements.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800/80 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        {m.type === 'ingreso' ? (
                          <ArrowUpCircle className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <ArrowDownCircle className="w-4 h-4 text-red-400" />
                        )}
                        <span className="text-zinc-200">{m.reason}</span>
                      </div>
                      <span
                        className={`font-mono-num font-bold ${
                          m.type === 'ingreso' ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {m.type === 'ingreso' ? '+' : '-'}${m.amount.toFixed(2)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Close Register Form */}
          <form
            onSubmit={handleClose}
            className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2 text-red-400 font-bold">
              <Calculator className="w-5 h-5" />
              <span>Realizar Corte de Caja</span>
            </div>

            <div className="text-xs space-y-1.5 bg-zinc-950 p-3.5 rounded-xl border border-zinc-800">
              <div className="flex justify-between text-zinc-400">
                <span>Ventas en Efectivo:</span>
                <span className="font-mono-num text-zinc-200">${reg.cash_sales.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Ventas con Tarjeta:</span>
                <span className="font-mono-num text-zinc-200">${reg.card_sales.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Transferencias:</span>
                <span className="font-mono-num text-zinc-200">${reg.transfer_sales.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-emerald-400 font-bold pt-1 border-t border-zinc-800">
                <span>Efectivo Esperado:</span>
                <span className="font-mono-num">${(state?.expectedCash || 0).toFixed(2)}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1">
                Efectivo contado en gaveta ($)
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={finalAmount}
                onChange={(e) => setFinalAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-base font-mono-num text-white focus:outline-none focus:border-red-500"
                required
              />
            </div>

            {finalAmount !== '' && (
              <div className="text-xs flex justify-between px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800">
                <span className="text-zinc-400">Diferencia:</span>
                <span
                  className={`font-mono-num font-bold ${
                    Number(finalAmount) - (state?.expectedCash || 0) >= 0
                      ? 'text-emerald-400'
                      : 'text-red-400'
                  }`}
                >
                  ${(Number(finalAmount) - (state?.expectedCash || 0)).toFixed(2)}
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1">
                Observaciones del cierre
              </label>
              <textarea
                rows={2}
                value={closeNotes}
                onChange={(e) => setCloseNotes(e.target.value)}
                placeholder="Notas opcionales..."
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-extrabold text-sm cursor-pointer"
            >
              Cerrar Turno y Guardar Corte
            </button>
          </form>
        </div>
      )}

      {/* History */}
      {history.length > 0 && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-800 bg-zinc-950 font-bold text-sm text-white">
            Historial de Cortes Recientes
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-zinc-400 border-b border-zinc-800 bg-zinc-950/60 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Turno</th>
                  <th className="px-4 py-2.5">Cajero</th>
                  <th className="px-4 py-2.5">Inicial</th>
                  <th className="px-4 py-2.5">Ventas</th>
                  <th className="px-4 py-2.5">Contado</th>
                  <th className="px-4 py-2.5">Diferencia</th>
                  <th className="px-4 py-2.5">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-2.5 text-zinc-300 font-mono-num">
                      {new Date(h.opened_at + 'Z').toLocaleString('es-MX')}
                    </td>
                    <td className="px-4 py-2.5 text-zinc-200">{h.cashier_name}</td>
                    <td className="px-4 py-2.5 font-mono-num">${h.initial_amount.toFixed(2)}</td>
                    <td className="px-4 py-2.5 font-mono-num text-amber-400 font-bold">
                      ${h.sales_total.toFixed(2)}
                    </td>
                    <td className="px-4 py-2.5 font-mono-num">
                      {h.final_amount !== null ? `$${h.final_amount.toFixed(2)}` : '—'}
                    </td>
                    <td
                      className={`px-4 py-2.5 font-mono-num font-bold ${
                        h.difference >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {h.status === 'closed' ? `$${h.difference.toFixed(2)}` : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          h.status === 'open'
                            ? 'bg-emerald-950 text-emerald-300'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {h.status === 'open' ? 'Abierta' : 'Cerrada'}
                      </span>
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
