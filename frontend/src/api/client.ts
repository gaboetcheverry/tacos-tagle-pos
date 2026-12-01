import type {
  AuditLogEntry,
  DailyStats,
  Order,
  OrderStatus,
  PosUser,
  Product,
  RegisterState,
  SettingsMap,
} from '../types/pos';

const BASE = '/api';
const TOKEN_KEY = 'tacos_tagle_token';
const USER_KEY = 'tacos_tagle_user';

export function getStoredSession(): { token: string; user: PosUser } | null {
  const token = sessionStorage.getItem(TOKEN_KEY);
  const rawUser = sessionStorage.getItem(USER_KEY);
  if (!token || !rawUser) return null;
  try {
    return { token, user: JSON.parse(rawUser) as PosUser };
  } catch {
    return null;
  }
}

export function setStoredSession(user: PosUser, token: string) {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = sessionStorage.getItem(TOKEN_KEY);
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let msg = `Error HTTP ${res.status}`;
    try {
      const err = await res.json();
      if (err?.error) msg = err.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  return res.json();
}

export const api = {
  // Products
  getProducts: () => request<Product[]>('/products'),
  createProduct: (data: Partial<Product>) =>
    request<Product>('/products', { method: 'POST', body: JSON.stringify(data) }),
  updateProduct: (id: number, data: Partial<Product>) =>
    request<Product>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  toggleProduct: (id: number) =>
    request<{ id: number; available: number }>(`/products/${id}/toggle`, { method: 'PATCH' }),
  deleteProduct: (id: number) =>
    request<{ deleted: boolean }>(`/products/${id}`, { method: 'DELETE' }),

  // Orders
  createOrder: (payload: Record<string, unknown>) =>
    request<Order>('/orders', { method: 'POST', body: JSON.stringify(payload) }),
  getOpenOrders: () => request<Order[]>('/orders/open'),
  addItemsToOrder: (id: number, items: Record<string, unknown>[]) =>
    request<Order>(`/orders/${id}/add-items`, {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),
  payOpenOrder: (id: number, payload: Record<string, unknown>) =>
    request<Order>(`/orders/${id}/pay`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getTodayOrders: () => request<Order[]>('/orders/today'),
  getKitchenOrders: () => request<Order[]>('/orders/kitchen'),
  updateOrderStatus: (id: number, status: OrderStatus) =>
    request<{ id: number; status: OrderStatus }>(`/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  reprintOrder: (id: number) =>
    request<{ printed: boolean; message: string }>(`/orders/${id}/reprint`, { method: 'POST' }),
  getStats: (from?: string, to?: string) => {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const qs = params.toString();
    return request<DailyStats>(`/orders/stats${qs ? `?${qs}` : ''}`);
  },

  // Cash register
  getCurrentRegister: () => request<RegisterState>('/cash-register/current'),
  openRegister: (initialAmount: number, cashierName: string, notes = '') =>
    request('/cash-register/open', {
      method: 'POST',
      body: JSON.stringify({ initialAmount, cashierName, notes }),
    }),
  closeRegister: (finalAmount: number, notes = '') =>
    request('/cash-register/close', {
      method: 'POST',
      body: JSON.stringify({ finalAmount, notes }),
    }),
  addCashMovement: (type: 'ingreso' | 'retiro', amount: number, reason: string) =>
    request('/cash-register/movement', {
      method: 'POST',
      body: JSON.stringify({ type, amount, reason }),
    }),
  getRegisterHistory: () => request<any[]>('/cash-register/history'),

  // Settings & Auth & Backups
  getSettings: () => request<SettingsMap>('/settings'),
  updateSettings: (data: SettingsMap) =>
    request<SettingsMap>('/settings', { method: 'PUT', body: JSON.stringify(data) }),
  testPrinter: () =>
    request<{ printed: boolean; message: string }>('/settings/test-printer', { method: 'POST' }),
  runBackup: () =>
    request<{ ok: boolean; fileName?: string; message: string }>('/settings/backup', {
      method: 'POST',
    }),
  downloadBackup: async () => {
    const token = sessionStorage.getItem(TOKEN_KEY);
    const res = await fetch(`${BASE}/settings/backup/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Error al descargar respaldo');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tacos-tagle-backup-${new Date().toISOString().slice(0, 10)}.db`;
    a.click();
    URL.revokeObjectURL(url);
  },
  getAuditLogs: () => request<AuditLogEntry[]>('/settings/audit-logs'),
  printComanda: (orderId: number) =>
    request<{ printed: boolean; message: string }>(`/orders/${orderId}/print-comanda`, {
      method: 'POST',
    }),
  printPreBill: (payload: Record<string, unknown>) =>
    request<{ printed: boolean; message: string }>('/orders/print-prebill', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getUsers: () => request<PosUser[]>('/auth/users'),
  verifyPin: async (pin: string, requiredRole?: 'admin' | 'cashier') => {
    const user = await request<PosUser>('/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ pin, requiredRole }),
    });
    if (user.token) {
      setStoredSession({ id: user.id, name: user.name, role: user.role }, user.token);
    }
    return user;
  },
  updateUserPin: (userId: number, adminPin: string, newPin: string) =>
    request<{ updated: boolean }>(`/auth/users/${userId}/pin`, {
      method: 'PUT',
      body: JSON.stringify({ adminPin, newPin }),
    }),
};
