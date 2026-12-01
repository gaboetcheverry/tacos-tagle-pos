import { useEffect, useState } from 'react';
import { Calculator, Edit2, Plus, Power, Trash2, Utensils } from 'lucide-react';
import { api } from '../../api/client';
import type { Product, SettingsMap } from '../../types/pos';

interface MenuManagerProps {
  products: Product[];
  settings?: SettingsMap;
  onRefresh: () => void;
}

const CATEGORIES = ['Tacos al Carbón', 'Especialidades', 'Antojitos', 'Extras', 'Bebidas'];

export function MenuManager({ products, settings, onRefresh }: MenuManagerProps) {
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [showCalc, setShowCalc] = useState(false);

  // Recipe / Kilo cost calculator state
  const [packCost, setPackCost] = useState('180');
  const [portions, setPortions] = useState('15');
  const [tortillaCost, setTortillaCost] = useState('1.30');
  const [extrasCost, setExtrasCost] = useState('1.50');

  // Estimated operating expense % of sales (rent, payroll, utilities) for per-product Net Margin
  const [operatingPct, setOperatingPct] = useState<number>(20);
  const [autoPctLabel, setAutoPctLabel] = useState<string>('Estimado base');

  useEffect(() => {
    const now = new Date();
    const fromDate = new Date(now);
    fromDate.setDate(fromDate.getDate() - 29);
    const toYMD = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;

    api
      .getStats(toYMD(fromDate), toYMD(now))
      .then((s) => {
        if (s.totalSales > 0 && s.totalExpenses > 0) {
          const pct = Math.min(80, Math.max(0, (s.totalExpenses / s.totalSales) * 100));
          setOperatingPct(Number(pct.toFixed(1)));
          setAutoPctLabel('Calculado de últimos 30 días');
        } else if (Number(settings?.daily_fixed_expenses || 0) > 0) {
          setAutoPctLabel('Gasto fijo configurado (sin ventas suficientes aún)');
        }
      })
      .catch(() => {});
  }, [settings?.daily_fixed_expenses]);

  const calcUnitCost = () => {
    const p = Math.max(1, Number(portions || 1));
    const protein = Number(packCost || 0) / p;
    return Number((protein + Number(tortillaCost || 0) + Number(extrasCost || 0)).toFixed(2));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name || editing.price === undefined) return;

    if (editing.id) {
      await api.updateProduct(editing.id, editing);
    } else {
      await api.createProduct(editing);
    }
    setEditing(null);
    setShowCalc(false);
    onRefresh();
  };

  const handleToggle = async (id: number) => {
    await api.toggleProduct(id);
    onRefresh();
  };

  const handleDelete = async (id: number) => {
    if (!confirm('¿Eliminar este producto del menú?')) return;
    await api.deleteProduct(id);
    onRefresh();
  };

  const recipeTotal = calcUnitCost();

  return (
    <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            <Utensils className="w-6 h-6 text-red-500" />
            Menú, Costos y Márgenes
          </h2>
          <p className="text-sm text-zinc-400">
            Calcula el costo real por kilo/porción y visualiza el margen bruto y neto por producto
          </p>
        </div>

        <button
          onClick={() => {
            setEditing({
              name: '',
              price: 25,
              cost: 10,
              category: 'Tacos al Carbón',
              description: '',
              available: 1,
              image_url: '',
            });
            setShowCalc(false);
          }}
          className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Nuevo Producto
        </button>
      </div>

      {/* Operating Expense % Bar for Per-Product Net Margin */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-zinc-200">
            Gasto Operativo sobre Ventas (Renta, Sueldos, Luz, Gas):{' '}
            <span className="text-sky-400 font-mono-num">{operatingPct.toFixed(1)}%</span>
          </p>
          <p className="text-[11px] text-zinc-400">
            {autoPctLabel} · Se descuenta proporcionalmente a cada producto para estimar su{' '}
            <strong className="text-zinc-200">Margen Neto</strong>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs text-zinc-400">Ajustar %:</label>
          <input
            type="number"
            min="0"
            max="80"
            step="0.5"
            value={operatingPct}
            onChange={(e) => setOperatingPct(Math.max(0, Math.min(80, Number(e.target.value || 0))))}
            className="w-20 px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-xl text-xs font-mono-num text-white"
          />
        </div>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Nombre</label>
              <input
                type="text"
                value={editing.name || ''}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
                required
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Precio Venta ($)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={editing.price ?? 0}
                onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm font-mono-num text-white"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-zinc-400">Costo Insumos ($)</label>
                <button
                  type="button"
                  onClick={() => setShowCalc((v) => !v)}
                  className="text-[11px] text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  {showCalc ? 'Ocultar calculadora' : 'Calcular por kilo'}
                </button>
              </div>
              <input
                type="number"
                min="0"
                step="0.1"
                value={editing.cost ?? 0}
                onChange={(e) => setEditing({ ...editing, cost: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm font-mono-num text-white"
                required
              />
              {(() => {
                const price = editing.price || 0;
                const cost = editing.cost || 0;
                const gross = price - cost;
                const grossPct = price > 0 ? (gross / price) * 100 : 0;
                const net = gross - price * (operatingPct / 100);
                const netPct = price > 0 ? (net / price) * 100 : 0;
                return (
                  <p className="text-[11px] text-zinc-400 mt-1 font-mono-num">
                    Bruto: <span className="text-emerald-400 font-bold">${gross.toFixed(2)} ({grossPct.toFixed(1)}%)</span> · Neto:{' '}
                    <span className="text-sky-400 font-bold">${net.toFixed(2)} ({netPct.toFixed(1)}%)</span>
                  </p>
                );
              })()}
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Categoría</label>
              <select
                value={editing.category || 'Tacos al Carbón'}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Descripción</label>
              <input
                type="text"
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Imagen (ruta o URL)</label>
              <input
                type="text"
                placeholder="/images/pastor.jpg"
                value={editing.image_url || ''}
                onChange={(e) => setEditing({ ...editing, image_url: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
              />
            </div>
          </div>

          {/* Recipe Cost Calculator */}
          {showCalc && (
            <div className="bg-zinc-950 border border-amber-500/40 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                  <Calculator className="w-4 h-4" />
                  Calculadora Rápida de Costo por Kilo / Receta
                </p>
                <span className="font-mono-num text-sm font-black text-emerald-400">
                  Costo Unitario: ${recipeTotal.toFixed(2)}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    Precio Kilo / Paquete ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={packCost}
                    onChange={(e) => setPackCost(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono-num text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    Porciones que rinde
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={portions}
                    onChange={(e) => setPortions(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono-num text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    Tortillas / Envase ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={tortillaCost}
                    onChange={(e) => setTortillaCost(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono-num text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    Verdura, Salsa, Carbón ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={extrasCost}
                    onChange={(e) => setExtrasCost(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono-num text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setEditing({ ...editing, cost: recipeTotal });
                    setShowCalc(false);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs cursor-pointer"
                >
                  Usar ${recipeTotal.toFixed(2)} como Costo Insumos
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setShowCalc(false);
              }}
              className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-sm cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer"
            >
              Guardar Producto
            </button>
          </div>
        </form>
      )}

      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-950 text-zinc-400 text-xs uppercase border-b border-zinc-800">
              <tr>
                <th className="px-4 py-3">Producto</th>
                <th className="px-4 py-3">Categoría</th>
                <th className="px-4 py-3">Precio</th>
                <th className="px-4 py-3">Costo</th>
                <th className="px-4 py-3">Utilidad Bruta</th>
                <th className="px-4 py-3">Utilidad Neta Est.</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {products.map((p) => {
                const cost = Number(p.cost || 0);
                const gross = p.price - cost;
                const grossPct = p.price > 0 ? (gross / p.price) * 100 : 0;
                const net = gross - p.price * (operatingPct / 100);
                const netPct = p.price > 0 ? (net / p.price) * 100 : 0;

                return (
                  <tr key={p.id} className="hover:bg-zinc-800/30">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {p.image_url ? (
                          <img
                            src={p.image_url}
                            alt={p.name}
                            className="w-10 h-10 rounded-lg object-cover bg-zinc-950"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-zinc-950 flex items-center justify-center text-red-500/50">
                            <Utensils className="w-4 h-4" />
                          </div>
                        )}
                        <div>
                          <p className="font-bold text-zinc-100">{p.name}</p>
                          {p.description && (
                            <p className="text-xs text-zinc-400 line-clamp-1">{p.description}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-300">{p.category}</td>
                    <td className="px-4 py-3 font-mono-num font-bold text-amber-400">
                      ${p.price.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono-num text-zinc-300">
                      ${cost.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono-num">
                      <span className="font-bold text-emerald-400">${gross.toFixed(2)}</span>
                      <span className="text-xs text-zinc-400 ml-1.5">({grossPct.toFixed(1)}%)</span>
                    </td>
                    <td className="px-4 py-3 font-mono-num">
                      <span
                        className={`font-bold ${
                          net >= 0 ? 'text-sky-400' : 'text-red-400'
                        }`}
                      >
                        ${net.toFixed(2)}
                      </span>
                      <span className="text-xs text-zinc-400 ml-1.5">({netPct.toFixed(1)}%)</span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleToggle(p.id)}
                        className={`px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                          p.available
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60'
                            : 'bg-red-950 text-red-400 border border-red-900/60'
                        }`}
                      >
                        <Power className="w-3 h-3" />
                        {p.available ? 'Disponible' : 'Agotado'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          onClick={() => {
                            setEditing(p);
                            setShowCalc(false);
                          }}
                          className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(p.id)}
                          className="p-1.5 rounded-lg bg-zinc-800 hover:bg-red-950 text-zinc-400 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
