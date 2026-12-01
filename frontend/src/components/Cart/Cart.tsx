import { useState } from 'react';
import {
  Banknote,
  CreditCard,
  FileText,
  MessageSquarePlus,
  Minus,
  Plus,
  ShoppingBag,
  Smartphone,
  Trash2,
  Utensils,
  Bike,
  FolderPlus,
  Tag,
  X,
} from 'lucide-react';
import { useCartStore } from '../../store/useCartStore';
import { api } from '../../api/client';
import type { CartItem, Order, OrderType, PaymentMethod, PrintDocMode } from '../../types/pos';
import { ItemModifierModal } from './ItemModifierModal';

interface CartProps {
  onOrderCreated: (order: Order, mode?: PrintDocMode) => void;
  onTabUpdated?: () => void;
  onCloseMobile?: () => void;
}

const ORDER_TYPES: Array<{ value: OrderType; label: string; icon: typeof Utensils }> = [
  { value: 'Aquí', label: 'Aquí', icon: Utensils },
  { value: 'Para llevar', label: 'Llevar', icon: ShoppingBag },
  { value: 'Domicilio', label: 'Domicilio', icon: Bike },
];

const PAYMENT_METHODS: Array<{ value: PaymentMethod; icon: typeof Banknote }> = [
  { value: 'Efectivo', icon: Banknote },
  { value: 'Tarjeta', icon: CreditCard },
  { value: 'Transferencia', icon: Smartphone },
];

export function Cart({ onOrderCreated, onTabUpdated, onCloseMobile }: CartProps) {
  const {
    items,
    activeOpenOrder,
    orderType,
    tableNumber,
    customerName,
    customerPhone,
    discount,
    updateQty,
    updateItemCustomization,
    removeItem,
    setOrderType,
    setTableNumber,
    setCustomerName,
    setCustomerPhone,
    setDiscount,
    clear,
    subtotal,
  } = useCartStore();

  const [paying, setPaying] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Efectivo');
  const [received, setReceived] = useState('');
  const [editingItem, setEditingItem] = useState<CartItem | null>(null);
  const [showDiscount, setShowDiscount] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const sub = (activeOpenOrder?.subtotal || 0) + subtotal();
  const grandTotal = Math.max(0, sub - discount);
  const receivedNum = Number(received || 0);
  const change = paymentMethod === 'Efectivo' ? receivedNum - grandTotal : 0;

  const mapItemsPayload = () =>
    items.map((i) => ({
      id: i.id,
      name: i.name,
      qty: i.qty,
      price: i.price,
      subtotal: i.qty * i.price,
      modifiers: i.modifiers,
      notes: i.notes,
    }));

  const handleOpenOrAddTab = async () => {
    if (items.length === 0) return;
    setErrorMsg('');
    setPaying(true);
    try {
      if (activeOpenOrder) {
        const updated = await api.addItemsToOrder(activeOpenOrder.id, mapItemsPayload());
        clear();
        onTabUpdated?.();
        onOrderCreated(updated, 'comanda');
      } else {
        const created = await api.createOrder({
          items: mapItemsPayload(),
          orderType,
          tableNumber,
          customerName,
          customerPhone,
          discount,
          paymentStatus: 'open',
        });
        clear();
        setShowDiscount(false);
        onTabUpdated?.();
        onOrderCreated(created, 'comanda');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al guardar cuenta');
    } finally {
      setPaying(false);
    }
  };

  const handlePay = async () => {
    if (!activeOpenOrder && items.length === 0) return;
    if (paymentMethod === 'Efectivo' && received !== '' && receivedNum < grandTotal) {
      setErrorMsg('El monto recibido es menor al total.');
      return;
    }

    setErrorMsg('');
    setPaying(true);
    try {
      const cashReceived =
        paymentMethod === 'Efectivo' ? (received === '' ? grandTotal : receivedNum) : 0;
      const changeGiven =
        paymentMethod === 'Efectivo' ? Math.max(0, cashReceived - grandTotal) : 0;

      let finishedOrder: Order;
      if (activeOpenOrder) {
        if (items.length > 0) {
          await api.addItemsToOrder(activeOpenOrder.id, mapItemsPayload());
        }
        finishedOrder = await api.payOpenOrder(activeOpenOrder.id, {
          paymentMethod,
          cashReceived,
          discount,
        });
      } else {
        finishedOrder = await api.createOrder({
          items: mapItemsPayload(),
          orderType,
          tableNumber,
          customerName,
          customerPhone,
          subtotal: sub,
          discount,
          total: grandTotal,
          paymentMethod,
          paymentStatus: 'paid',
          cashReceived,
          changeGiven,
        });
      }

      clear();
      setReceived('');
      setShowDiscount(false);
      onTabUpdated?.();
      onOrderCreated(finishedOrder, 'ticket');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al procesar la orden');
    } finally {
      setPaying(false);
    }
  };

  const handlePreBill = () => {
    const mergedItems = [
      ...(activeOpenOrder?.items || []),
      ...mapItemsPayload(),
    ];
    if (mergedItems.length === 0) return;
    const preBillOrder: Order = {
      id: activeOpenOrder?.id || 0,
      ticket_number: activeOpenOrder?.ticket_number || 0,
      order_type: orderType,
      table_number: tableNumber,
      customer_name: customerName,
      customer_phone: customerPhone,
      items: mergedItems,
      subtotal: sub,
      discount,
      total: grandTotal,
      payment_method: paymentMethod,
      cash_received: 0,
      change_given: 0,
      status: 'Preparando',
      cashier_name: 'Caja Principal',
      notes: '',
      created_at: activeOpenOrder?.created_at || '',
    };
    onOrderCreated(preBillOrder, 'cuenta');
  };

  const totalCount = items.reduce((acc, i) => acc + i.qty, 0);

  return (
    <aside className="w-full md:w-[390px] lg:w-[410px] bg-zinc-950 border-l border-zinc-800/90 flex flex-col shrink-0">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-zinc-800 bg-gradient-to-r from-red-700 to-red-600 text-white flex items-center justify-between">
        <div>
          <h2 className="text-base font-extrabold tracking-tight">Orden Actual</h2>
          <p className="text-xs text-red-100/90">
            {totalCount} {totalCount === 1 ? 'producto' : 'productos'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {items.length > 0 && (
            <button
              onClick={clear}
              className="text-xs px-2.5 py-1 rounded-lg bg-black/25 hover:bg-black/40 text-white/90 transition cursor-pointer"
            >
              Limpiar
            </button>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="md:hidden p-1.5 rounded-lg bg-black/25 hover:bg-black/40 text-white cursor-pointer"
              title="Volver al menú"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Order Type & Table / Customer */}
      <div className="p-3 border-b border-zinc-800/80 space-y-2.5 bg-zinc-900/50">
        <div className="grid grid-cols-3 gap-1.5">
          {ORDER_TYPES.map(({ value, label, icon: Icon }) => {
            const active = orderType === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setOrderType(value)}
                className={`py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-red-600 text-white shadow'
                    : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          {orderType === 'Aquí' && (
            <input
              type="text"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              placeholder="Mesa # (ej. 4)"
              className="w-28 px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
            />
          )}
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder={orderType === 'Domicilio' ? 'Nombre / Dirección' : 'Cliente (opcional)'}
            className="flex-1 px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
          />
          {orderType === 'Domicilio' && (
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Tel."
              className="w-28 px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
            />
          )}
        </div>
      </div>

      {/* Items List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {activeOpenOrder && (
          <div className="bg-amber-950/40 border border-amber-700/50 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-amber-300">
              <span>
                Cuenta Abierta #{String(activeOpenOrder.ticket_number).padStart(3, '0')}
                {activeOpenOrder.table_number ? ` · Mesa ${activeOpenOrder.table_number}` : ''}
              </span>
              <span className="font-mono-num">${activeOpenOrder.subtotal.toFixed(2)}</span>
            </div>
            <div className="text-[11px] text-zinc-300 space-y-0.5 max-h-28 overflow-y-auto">
              {activeOpenOrder.items.map((it, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {it.qty}x {it.name}
                  </span>
                  <span className="font-mono-num text-zinc-400">${Number(it.subtotal).toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {items.length === 0 && !activeOpenOrder ? (
          <div className="h-full flex flex-col items-center justify-center text-zinc-500 py-10">
            <ShoppingBag className="w-10 h-10 mb-2 opacity-30" />
            <p className="text-sm font-medium">Carrito vacío</p>
            <p className="text-xs text-zinc-600 mt-0.5">Toca un producto del menú para agregarlo</p>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.lineId}
              className="bg-zinc-900/90 border border-zinc-800/90 rounded-xl p-2.5 flex flex-col gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-zinc-100 truncate">{item.name}</p>
                  <p className="text-xs text-zinc-400 font-mono-num">
                    ${item.price.toFixed(2)} c/u ·{' '}
                    <span className="text-amber-400 font-bold">
                      ${(item.price * item.qty).toFixed(2)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateQty(item.lineId, item.qty - 1)}
                    className="w-7 h-7 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-7 text-center font-mono-num text-sm font-bold">
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQty(item.lineId, item.qty + 1)}
                    className="w-7 h-7 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.lineId)}
                    className="w-7 h-7 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-950/40 flex items-center justify-center ml-0.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Modifiers & Notes row */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1 flex-1">
                  {item.modifiers.map((m) => (
                    <span
                      key={m}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-red-950/60 text-red-300 border border-red-900/50"
                    >
                      {m}
                    </span>
                  ))}
                  {item.notes && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-950/50 text-amber-300 border border-amber-900/50">
                      "{item.notes}"
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setEditingItem(item)}
                  className="text-[11px] text-zinc-400 hover:text-amber-400 flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  {item.modifiers.length || item.notes ? 'Editar' : 'Notas'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Checkout Footer */}
      <div className="p-3.5 border-t border-zinc-800 bg-zinc-900/70 space-y-3">
        {/* Discount toggle */}
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <button
            type="button"
            onClick={() => setShowDiscount((v) => !v)}
            className="flex items-center gap-1 hover:text-amber-400 transition cursor-pointer"
          >
            <Tag className="w-3.5 h-3.5" />
            {discount > 0 ? `Descuento: -$${discount.toFixed(2)}` : 'Aplicar descuento'}
          </button>
          {discount > 0 && (
            <span className="font-mono-num">Subtotal: ${sub.toFixed(2)}</span>
          )}
        </div>

        {showDiscount && (
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              value={discount || ''}
              onChange={(e) => setDiscount(Number(e.target.value || 0))}
              placeholder="Descuento en $"
              className="flex-1 px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
            />
            <button
              type="button"
              onClick={() => {
                setDiscount(0);
                setShowDiscount(false);
              }}
              className="text-xs px-2.5 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700 cursor-pointer"
            >
              Quitar
            </button>
          </div>
        )}

        <div className="flex items-baseline justify-between">
          <span className="text-sm font-bold uppercase tracking-wider text-zinc-400">Total</span>
          <span className="font-mono-num text-3xl font-black text-amber-400">
            ${grandTotal.toFixed(2)}
          </span>
        </div>

        {(items.length > 0 || activeOpenOrder) && (
          <>
            {/* Payment Method */}
            <div className="grid grid-cols-3 gap-1.5">
              {PAYMENT_METHODS.map(({ value, icon: Icon }) => {
                const active = paymentMethod === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setPaymentMethod(value)}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-zinc-950 shadow font-bold'
                        : 'bg-zinc-950 text-zinc-300 border border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {value}
                  </button>
                );
              })}
            </div>

            {/* Cash input & quick denominations */}
            {paymentMethod === 'Efectivo' && (
              <div className="space-y-2">
                <div className="flex gap-1.5">
                  {[50, 100, 200, 500].map((bill) => (
                    <button
                      key={bill}
                      type="button"
                      onClick={() => setReceived(String(bill))}
                      className="flex-1 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-mono-num font-semibold text-zinc-200 cursor-pointer"
                    >
                      ${bill}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setReceived(String(grandTotal))}
                    className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-amber-400 cursor-pointer"
                  >
                    Exacto
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    placeholder="Efectivo recibido..."
                    value={received}
                    onChange={(e) => setReceived(e.target.value)}
                    className="flex-1 px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm font-mono-num text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
                  />
                  {received !== '' && change >= 0 && (
                    <div className="px-3 py-2 rounded-xl bg-emerald-950/60 border border-emerald-800/60 text-right">
                      <span className="block text-[10px] text-emerald-400 uppercase font-semibold">
                        Cambio
                      </span>
                      <span className="font-mono-num text-sm font-extrabold text-emerald-300">
                        ${change.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {errorMsg && (
              <p className="text-xs text-red-400 bg-red-950/50 border border-red-900/60 px-3 py-1.5 rounded-lg">
                {errorMsg}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handlePreBill}
                title="Imprimir recibo de cuenta (pre-cuenta)"
                className="px-3 py-3.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold rounded-xl transition text-xs flex items-center gap-1 cursor-pointer shrink-0"
              >
                <FileText className="w-4 h-4 text-sky-400" />
                Cuenta
              </button>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={handleOpenOrAddTab}
                  disabled={paying}
                  title={activeOpenOrder ? 'Enviar nueva ronda a cuenta abierta' : 'Guardar como cuenta abierta sin cobrar'}
                  className="px-3 py-3.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-extrabold rounded-xl transition text-xs flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <FolderPlus className="w-4 h-4" />
                  {activeOpenOrder ? '+ Ronda' : 'Abrir'}
                </button>
              )}
              <button
                type="button"
                onClick={handlePay}
                disabled={paying}
                className="flex-1 py-3.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:opacity-50 text-white font-extrabold rounded-xl shadow-lg shadow-emerald-600/25 transition text-sm tracking-wide cursor-pointer"
              >
                {paying ? 'PROCESANDO...' : `COBRAR $${grandTotal.toFixed(2)}`}
              </button>
            </div>
          </>
        )}
      </div>

      {editingItem && (
        <ItemModifierModal
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSave={updateItemCustomization}
        />
      )}
    </aside>
  );
}
