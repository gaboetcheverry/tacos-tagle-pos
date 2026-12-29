import { useState } from 'react';
import { Delete, Lock, ShieldCheck, X } from 'lucide-react';
import { api } from '../../api/client';
import type { PosUser } from '../../types/pos';

interface PinModalProps {
  title?: string;
  subtitle?: string;
  requiredRole?: 'admin' | 'cashier';
  showDemoPins?: boolean;
  onSuccess: (user: PosUser) => void;
  onCancel?: () => void;
}

export function PinModal({
  title = 'Autorización por PIN',
  subtitle = 'Ingresa tu PIN de acceso para continuar',
  requiredRole,
  showDemoPins = false,
  onSuccess,
  onCancel,
}: PinModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleDigit = (d: string) => {
    if (pin.length >= 6) return;
    setError('');
    setPin((p) => p + d);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!pin) return;
    setLoading(true);
    setError('');
    try {
      const user = await api.verifyPin(pin, requiredRole);
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PIN inválido');
      setPin('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-xs shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-zinc-950 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {requiredRole === 'admin' ? (
              <ShieldCheck className="w-5 h-5 text-amber-400" />
            ) : (
              <Lock className="w-5 h-5 text-red-500" />
            )}
            <h3 className="font-bold text-sm text-white">{title}</h3>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Cerrar"
              title="Cerrar"
              className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-zinc-400 text-center">{subtitle}</p>

          {/* PIN Dots */}
          <div className="h-12 bg-zinc-950 border border-zinc-800 rounded-xl flex items-center justify-center gap-3">
            {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
              <span
                key={i}
                className={`w-3 h-3 rounded-full transition ${
                  i < pin.length ? 'bg-amber-400 scale-110' : 'bg-zinc-800'
                }`}
              />
            ))}
          </div>

          {error && (
            <p className="text-xs text-center text-red-400 bg-red-950/50 border border-red-900/60 py-1.5 px-2 rounded-lg">
              {error}
            </p>
          )}

          {/* Numeric Keypad */}
          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-mono-num font-bold text-lg cursor-pointer transition"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPin('')}
              className="py-3 rounded-xl bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 text-zinc-400 text-xs font-bold cursor-pointer"
            >
              Limpiar
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-mono-num font-bold text-lg cursor-pointer transition"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => setPin((p) => p.slice(0, -1))}
              aria-label="Borrar último dígito"
              title="Borrar"
              className="py-3 rounded-xl bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer"
            >
              <Delete className="w-4 h-4" />
            </button>
          </div>

          <button
            type="submit"
            disabled={loading || pin.length < 4}
            className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white font-extrabold text-sm cursor-pointer transition"
          >
            {loading ? 'Verificando...' : 'Confirmar PIN'}
          </button>

          {showDemoPins && (
            <p className="text-[10px] text-center text-zinc-500">
              Demo — Admin <span className="font-mono-num">1234</span> · Cajero{' '}
              <span className="font-mono-num">0000</span>
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
