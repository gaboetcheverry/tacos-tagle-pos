import { useState } from 'react';
import { X, Check } from 'lucide-react';
import type { CartItem } from '../../types/pos';

const QUICK_MODIFIERS = [
  'Con todo',
  'Sin cebolla',
  'Sin cilantro',
  'Con piña',
  'Sin piña',
  'Salsa roja',
  'Salsa verde',
  'Habanero',
  'Bien dorado',
  'Tortilla harina',
  'Limón extra',
  'Para llevar aparte',
];

interface ItemModifierModalProps {
  item: CartItem;
  onClose: () => void;
  onSave: (lineId: string, modifiers: string[], notes: string) => void;
}

export function ItemModifierModal({ item, onClose, onSave }: ItemModifierModalProps) {
  const [selected, setSelected] = useState<string[]>(item.modifiers || []);
  const [notes, setNotes] = useState<string>(item.notes || '');

  const toggleMod = (mod: string) => {
    setSelected((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 bg-zinc-950">
          <div>
            <h3 className="font-bold text-zinc-100">{item.name}</h3>
            <p className="text-xs text-zinc-400">Personalizar preparación para cocina</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Opciones rápidas
            </label>
            <div className="flex flex-wrap gap-2">
              {QUICK_MODIFIERS.map((mod) => {
                const active = selected.includes(mod);
                return (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => toggleMod(mod)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                      active
                        ? 'bg-red-600 text-white shadow-sm'
                        : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    {mod}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Nota adicional
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Cortar en dos, poca sal..."
              className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 bg-zinc-950 border-t border-zinc-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(item.lineId, selected, notes.trim());
              onClose();
            }}
            className="px-5 py-2 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-600/20 cursor-pointer"
          >
            Guardar cambios
          </button>
        </div>
      </div>
    </div>
  );
}
