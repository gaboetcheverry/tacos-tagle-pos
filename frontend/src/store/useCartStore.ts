import { create } from 'zustand';
import type { CartItem, Order, OrderType, Product } from '../types/pos';

interface CartState {
  items: CartItem[];
  activeOpenOrder: Order | null;
  orderType: OrderType;
  tableNumber: string;
  customerName: string;
  customerPhone: string;
  discount: number;
  orderNotes: string;
  setActiveOpenOrder: (order: Order | null) => void;
  addItem: (p: Product) => void;
  updateQty: (lineId: string, qty: number) => void;
  updateItemCustomization: (lineId: string, modifiers: string[], notes: string) => void;
  removeItem: (lineId: string) => void;
  setOrderType: (type: OrderType) => void;
  setTableNumber: (table: string) => void;
  setCustomerName: (name: string) => void;
  setCustomerPhone: (phone: string) => void;
  setDiscount: (discount: number) => void;
  setOrderNotes: (notes: string) => void;
  clear: () => void;
  subtotal: () => number;
  total: () => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  activeOpenOrder: null,
  orderType: 'Aquí',
  tableNumber: '',
  customerName: '',
  customerPhone: '',
  discount: 0,
  orderNotes: '',

  setActiveOpenOrder: (activeOpenOrder) =>
    set({
      activeOpenOrder,
      items: [],
      orderType: activeOpenOrder?.order_type || 'Aquí',
      tableNumber: activeOpenOrder?.table_number || '',
      customerName: activeOpenOrder?.customer_name || '',
      customerPhone: activeOpenOrder?.customer_phone || '',
      discount: activeOpenOrder?.discount || 0,
    }),

  addItem: (p) =>
    set((s) => {
      // Match an item with same product id and no custom modifiers/notes
      const existing = s.items.find(
        (i) => i.id === p.id && i.modifiers.length === 0 && !i.notes
      );
      if (existing) {
        return {
          items: s.items.map((i) =>
            i.lineId === existing.lineId ? { ...i, qty: i.qty + 1 } : i
          ),
        };
      }
      const lineId = `${p.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      return {
        items: [
          ...s.items,
          {
            lineId,
            id: p.id,
            name: p.name,
            price: p.price,
            category: p.category,
            image_url: p.image_url,
            qty: 1,
            modifiers: [],
            notes: '',
          },
        ],
      };
    }),

  updateQty: (lineId, qty) =>
    set((s) => ({
      items:
        qty <= 0
          ? s.items.filter((i) => i.lineId !== lineId)
          : s.items.map((i) => (i.lineId === lineId ? { ...i, qty } : i)),
    })),

  updateItemCustomization: (lineId, modifiers, notes) =>
    set((s) => ({
      items: s.items.map((i) =>
        i.lineId === lineId ? { ...i, modifiers, notes } : i
      ),
    })),

  removeItem: (lineId) =>
    set((s) => ({ items: s.items.filter((i) => i.lineId !== lineId) })),

  setOrderType: (orderType) => set({ orderType }),
  setTableNumber: (tableNumber) => set({ tableNumber }),
  setCustomerName: (customerName) => set({ customerName }),
  setCustomerPhone: (customerPhone) => set({ customerPhone }),
  setDiscount: (discount) => set({ discount: Math.max(0, discount) }),
  setOrderNotes: (orderNotes) => set({ orderNotes }),

  clear: () =>
    set({
      items: [],
      activeOpenOrder: null,
      tableNumber: '',
      customerName: '',
      customerPhone: '',
      discount: 0,
      orderNotes: '',
    }),

  subtotal: () => get().items.reduce((sum, i) => sum + i.price * i.qty, 0),
  total: () => Math.max(0, get().subtotal() - get().discount),
}));
