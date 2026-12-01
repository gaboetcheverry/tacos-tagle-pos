import { useEffect, useMemo, useState } from 'react';
import { Flame, FolderOpen, Plus, Search, ShoppingBag, Sparkles } from 'lucide-react';
import { api } from '../../api/client';
import { useCartStore } from '../../store/useCartStore';
import { Cart } from '../Cart/Cart';
import { OpenTabsModal } from './OpenTabsModal';
import type { Order, PrintDocMode, Product, SettingsMap } from '../../types/pos';

interface POSScreenProps {
  products: Product[];
  settings: SettingsMap;
  onOrderCreated: (order: Order, mode?: PrintDocMode) => void;
}

export function POSScreen({ products, settings, onOrderCreated }: POSScreenProps) {
  const [category, setCategory] = useState<string>('Todos');
  const [search, setSearch] = useState<string>('');
  const [flashId, setFlashId] = useState<number | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [openTabs, setOpenTabs] = useState<Order[]>([]);
  const [showOpenTabs, setShowOpenTabs] = useState(false);
  const addItem = useCartStore((s) => s.addItem);
  const setActiveOpenOrder = useCartStore((s) => s.setActiveOpenOrder);
  const cartItems = useCartStore((s) => s.items);
  const cartTotal = useCartStore((s) => s.total());
  const cartCount = cartItems.reduce((acc, i) => acc + i.qty, 0);

  const loadOpenTabs = () => {
    api.getOpenOrders().then(setOpenTabs).catch(() => {});
  };

  useEffect(() => {
    loadOpenTabs();
  }, []);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(products.map((p) => p.category)));
    return ['Todos', ...cats];
  }, [products]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchesCat = category === 'Todos' || p.category === category;
      const matchesSearch =
        !search.trim() ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.description || '').toLowerCase().includes(search.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [products, category, search]);

  const handleAdd = (p: Product) => {
    if (!p.available) return;
    addItem(p);
    setFlashId(p.id);
    setTimeout(() => setFlashId((prev) => (prev === p.id ? null : prev)), 250);
  };

  return (
    <div className="relative flex flex-1 min-h-0 overflow-hidden">
      {/* Left: Menu Grid */}
      <div className="flex-1 flex flex-col min-w-0 p-3 sm:p-5 overflow-hidden">
        {/* Top bar: Search & Category Pills */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar taco, gringa, bebida..."
              className="w-full pl-10 pr-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-500 transition"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Flame className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">{settings.tagline || 'Encendiendo el Antojo'}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                loadOpenTabs();
                setShowOpenTabs(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-2 cursor-pointer transition"
            >
              <FolderOpen className="w-4 h-4" />
              Cuentas Abiertas ({openTabs.length})
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex gap-2 mb-4 overflow-x-auto pb-1 shrink-0">
          {categories.map((c) => {
            const active = category === c;
            return (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-red-600 text-white shadow-lg shadow-red-600/25'
                    : 'bg-zinc-900 text-zinc-300 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800'
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-zinc-500">
              <Sparkles className="w-10 h-10 mb-2 opacity-40" />
              <p className="text-sm">No se encontraron productos con ese filtro</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 pb-6">
              {filtered.map((p) => {
                const isFlashing = flashId === p.id;
                const unavailable = !p.available;
                return (
                  <button
                    key={p.id}
                    onClick={() => handleAdd(p)}
                    disabled={unavailable}
                    className={`group relative flex flex-col bg-zinc-900/90 border rounded-2xl overflow-hidden text-left transition-all duration-150 ${
                      unavailable
                        ? 'opacity-45 grayscale cursor-not-allowed border-zinc-800'
                        : isFlashing
                        ? 'scale-95 border-amber-400 ring-2 ring-amber-400/50 cursor-pointer'
                        : 'border-zinc-800 hover:border-red-500/70 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/40 cursor-pointer'
                    }`}
                  >
                    {/* Image or Ember Placeholder */}
                    <div className="relative h-28 w-full bg-zinc-950 overflow-hidden">
                      {p.image_url ? (
                        <img
                          src={p.image_url}
                          alt={p.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-red-950/30">
                          <Flame className="w-8 h-8 text-red-500/50" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-transparent to-transparent" />

                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-sm text-[10px] font-semibold uppercase tracking-wider text-zinc-300 border border-white/10">
                        {p.category}
                      </span>

                      {!unavailable && (
                        <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-red-600 text-white flex items-center justify-center shadow-md opacity-90 group-hover:opacity-100 group-hover:scale-110 transition">
                          <Plus className="w-4 h-4" />
                        </span>
                      )}

                      {unavailable && (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs font-bold uppercase tracking-wider text-red-400">
                          Agotado
                        </span>
                      )}
                    </div>

                    {/* Content */}
                    <div className="p-3 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="font-bold text-sm text-zinc-100 leading-snug line-clamp-2">
                          {p.name}
                        </h3>
                        {p.description && (
                          <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2 leading-tight">
                            {p.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="font-mono-num text-base font-extrabold text-amber-400">
                          ${p.price.toFixed(2)}
                        </span>
                        {p.track_stock === 1 && (
                          <span className="text-[10px] text-zinc-400">
                            Stock: {p.stock ?? 0}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Floating Mobile Cart Button */}
      <button
        type="button"
        onClick={() => setMobileCartOpen(true)}
        className="md:hidden fixed bottom-4 left-4 right-4 z-30 py-3.5 px-5 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-extrabold text-sm shadow-2xl shadow-red-900/50 flex items-center justify-between cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <ShoppingBag className="w-5 h-5" />
          Ver Orden ({cartCount})
        </span>
        <span className="font-mono-num text-base text-amber-300">${cartTotal.toFixed(2)}</span>
      </button>

      {/* Right: Cart Panel (Drawer on mobile, fixed side panel on md+) */}
      <div
        className={`${
          mobileCartOpen ? 'fixed inset-0 z-40 flex' : 'hidden'
        } md:static md:z-auto md:flex shrink-0`}
      >
        <Cart
          onCloseMobile={() => setMobileCartOpen(false)}
          onTabUpdated={loadOpenTabs}
          onOrderCreated={(order, mode) => {
            setMobileCartOpen(false);
            loadOpenTabs();
            onOrderCreated(order, mode);
          }}
        />
      </div>

      {showOpenTabs && (
        <OpenTabsModal
          orders={openTabs}
          onClose={() => setShowOpenTabs(false)}
          onSelectOrder={(order) => {
            setActiveOpenOrder(order);
            setMobileCartOpen(true);
          }}
          onPrintDocument={(order, mode) => {
            setShowOpenTabs(false);
            onOrderCreated(order, mode);
          }}
        />
      )}
    </div>
  );
}
