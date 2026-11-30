import { useState } from 'react';
import { Edit2, Plus, Power, Trash2, Utensils } from 'lucide-react';
import { api } from '../../api/client';
import type { Product } from '../../types/pos';

interface MenuManagerProps {
  products: Product[];
  onRefresh: () => void;
}

const CATEGORIES = ['Tacos al Carbón', 'Especialidades', 'Antojitos', 'Extras', 'Bebidas'];

export function MenuManager({ products, onRefresh }: MenuManagerProps) {
  const [editing, setEditing] = useState<Partial<Product> | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name || editing.price === undefined) return;

    if (editing.id) {
      await api.updateProduct(editing.id, editing);
    } else {
      await api.createProduct(editing);
    }
    setEditing(null);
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

  return (
    <div className="flex-1 p-6 overflow-y-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            <Utensils className="w-6 h-6 text-red-500" />
            Menú e Inventario
          </h2>
          <p className="text-sm text-zinc-400">
            Administra precios, disponibilidad al instante y catálogo de Tacos Tagle
          </p>
        </div>

        <button
          onClick={() =>
            setEditing({
              name: '',
              price: 25,
              cost: 10,
              category: 'Tacos al Carbón',
              description: '',
              available: 1,
              image_url: '',
            })
          }
          className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nuevo Producto
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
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
            <label className="block text-xs text-zinc-400 mb-1">Costo Insumos ($)</label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={editing.cost ?? 0}
              onChange={(e) => setEditing({ ...editing, cost: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm font-mono-num text-white"
              required
            />
            <p className="text-[11px] text-zinc-400 mt-1 font-mono-num">
              Utilidad: <span className="text-emerald-400 font-bold">${((editing.price || 0) - (editing.cost || 0)).toFixed(2)}</span> · Margen:{' '}
              <span className="text-amber-400 font-bold">
                {(editing.price || 0) > 0
                  ? ((((editing.price || 0) - (editing.cost || 0)) / (editing.price || 1)) * 100).toFixed(1)
                  : '0.0'}
                %
              </span>
            </p>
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

          <div className="sm:col-span-2">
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

          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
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
              <th className="px-4 py-3">Utilidad</th>
              <th className="px-4 py-3">Margen %</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {products.map((p) => {
              const cost = Number(p.cost || 0);
              const profit = p.price - cost;
              const margin = p.price > 0 ? (profit / p.price) * 100 : 0;
              const marginColor =
                margin >= 55
                  ? 'text-emerald-400 bg-emerald-950/60 border-emerald-800/60'
                  : margin >= 35
                  ? 'text-amber-300 bg-amber-950/60 border-amber-800/60'
                  : 'text-red-400 bg-red-950/60 border-red-900/60';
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
                  <td className="px-4 py-3 font-mono-num font-bold text-emerald-400">
                    ${profit.toFixed(2)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-mono-num font-bold border ${marginColor}`}>
                      {margin.toFixed(1)}%
                    </span>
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
                        onClick={() => setEditing(p)}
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
