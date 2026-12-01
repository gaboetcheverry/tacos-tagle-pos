export type OrderType = 'Aquí' | 'Para llevar' | 'Domicilio';
export type PaymentMethod = 'Efectivo' | 'Tarjeta' | 'Transferencia';
export type OrderStatus = 'Preparando' | 'Listo' | 'Entregado' | 'Cancelado';

export interface Product {
  id: number;
  name: string;
  price: number;
  cost: number;
  category: string;
  description?: string;
  available: number;
  image_url?: string;
  track_stock?: number;
  stock?: number;
  sort_order?: number;
}

export interface CartItem {
  lineId: string;
  id: number;
  name: string;
  price: number;
  category: string;
  image_url?: string;
  qty: number;
  modifiers: string[];
  notes: string;
}

export interface OrderItemPayload {
  id?: number;
  name: string;
  qty: number;
  price: number;
  subtotal: number;
  modifiers?: string[];
  notes?: string;
}

export interface Order {
  id: number;
  ticket_number: number;
  order_type: OrderType;
  table_number: string;
  customer_name: string;
  customer_phone: string;
  items: OrderItemPayload[];
  subtotal: number;
  discount: number;
  total: number;
  payment_method: PaymentMethod;
  payment_status?: 'open' | 'paid';
  cash_received: number;
  change_given: number;
  status: OrderStatus;
  cashier_name: string;
  notes: string;
  created_at: string;
  printResult?: {
    printed: boolean;
    message: string;
  };
}

export interface CashRegister {
  id: number;
  opened_at: string;
  closed_at: string | null;
  initial_amount: number;
  final_amount: number | null;
  expected_amount: number;
  sales_total: number;
  cash_sales: number;
  card_sales: number;
  transfer_sales: number;
  difference: number;
  status: 'open' | 'closed';
  cashier_name: string;
  notes: string;
}

export interface CashMovement {
  id: number;
  register_id: number;
  type: 'ingreso' | 'retiro';
  amount: number;
  reason: string;
  created_at: string;
}

export interface RegisterState {
  register: CashRegister | null;
  movements: CashMovement[];
  ingresos?: number;
  retiros?: number;
  expectedCash: number;
}

export interface DailyStats {
  date: string;
  from: string;
  to: string;
  daysCount: number;
  grossSales: number;
  totalDiscounts: number;
  totalSales: number;
  totalCost: number;
  grossProfit: number;
  grossMarginPct: number;
  cashWithdrawals: number;
  fixedDailyExpenses: number;
  fixedPeriodExpenses: number;
  totalExpenses: number;
  netProfit: number;
  netMarginPct: number;
  totalOrders: number;
  avgTicket: number;
  byPayment: Record<string, number>;
  byOrderType: Record<string, number>;
  topProducts: Array<{
    name: string;
    qty: number;
    revenue: number;
    cost: number;
    profit: number;
    marginPct: number;
  }>;
  hourlySales: Array<{ hour: string; amount: number }>;
}

export type SettingsMap = Record<string, string>;

export type PrintDocMode = 'ticket' | 'comanda' | 'cuenta';

export interface PosUser {
  id: number;
  name: string;
  role: 'admin' | 'cashier';
  active?: number;
  token?: string;
}

export interface AuditLogEntry {
  id: number;
  user_id: number | null;
  user_name: string;
  user_role: string;
  action: string;
  details: string;
  ip: string;
  created_at: string;
}
