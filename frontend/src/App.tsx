import { useEffect, useState } from 'react';
import {
  BarChart3,
  ChefHat,
  Phone,
  Receipt,
  Settings as SettingsIcon,
  ShieldCheck,
  ShoppingCart,
  UserCheck,
  Utensils,
  Wallet,
} from 'lucide-react';
import { api, clearStoredSession, getStoredSession } from './api/client';
import type { Order, PosUser, PrintDocMode, Product, SettingsMap } from './types/pos';
import { POSScreen } from './components/POS/POSScreen';
import { KitchenDisplay } from './components/KDS/KitchenDisplay';
import { OrdersHistory } from './components/Orders/OrdersHistory';
import { CashRegisterPanel } from './components/CashRegister/CashRegisterPanel';
import { MenuManager } from './components/Menu/MenuManager';
import { ReportsView } from './components/Reports/ReportsView';
import { SettingsView } from './components/Settings/SettingsView';
import { TicketModal } from './components/Orders/TicketModal';
import { PinModal } from './components/Auth/PinModal';

type Tab = 'pos' | 'kds' | 'orders' | 'cash' | 'menu' | 'reports' | 'settings';

const NAV_ITEMS: Array<{
  id: Tab;
  label: string;
  shortLabel: string;
  icon: typeof ShoppingCart;
  adminOnly?: boolean;
}> = [
  { id: 'pos', label: 'Punto de Venta', shortLabel: 'POS', icon: ShoppingCart },
  { id: 'kds', label: 'Cocina (KDS)', shortLabel: 'Cocina', icon: ChefHat },
  { id: 'orders', label: 'Pedidos', shortLabel: 'Pedidos', icon: Receipt },
  { id: 'cash', label: 'Corte de Caja', shortLabel: 'Caja', icon: Wallet, adminOnly: true },
  { id: 'menu', label: 'Menú', shortLabel: 'Menú', icon: Utensils, adminOnly: true },
  { id: 'reports', label: 'Reportes', shortLabel: 'Reportes', icon: BarChart3, adminOnly: true },
  { id: 'settings', label: 'Configuración', shortLabel: 'Ajustes', icon: SettingsIcon, adminOnly: true },
];

export function App() {
  const [tab, setTab] = useState<Tab>('pos');
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<SettingsMap>({});
  const [registerOpen, setRegisterOpen] = useState<boolean>(false);
  const [activeTicket, setActiveTicket] = useState<Order | null>(null);
  const [ticketMode, setTicketMode] = useState<PrintDocMode>('ticket');
  const [currentUser, setCurrentUser] = useState<PosUser | null>(
    () => getStoredSession()?.user || null
  );
  const [pinRequest, setPinRequest] = useState<{
    requiredRole?: 'admin' | 'cashier';
    title: string;
    subtitle: string;
    onSuccess: (user: PosUser) => void;
  } | null>(null);
  const [clock, setClock] = useState<string>(() =>
    new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
  );

  const loadInitial = async () => {
    try {
      const [prods, sets] = await Promise.all([
        api.getProducts(),
        api.getSettings(),
      ]);
      setProducts(prods);
      setSettings(sets);
      if (getStoredSession()) {
        const reg = await api.getCurrentRegister();
        setRegisterOpen(Boolean(reg.register));
      }
    } catch (err) {
      console.error('Error cargando datos iniciales:', err);
    }
  };

  useEffect(() => {
    if (settings.business_name) {
      document.title = `${settings.business_name} — Punto de Venta`;
    }
  }, [settings.business_name]);

  useEffect(() => {
    loadInitial();
    const timer = setInterval(() => {
      setClock(
        new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
      );
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const refreshRegisterStatus = async () => {
    const reg = await api.getCurrentRegister();
    setRegisterOpen(Boolean(reg.register));
  };

  const requireAdmin = (action: () => void) => {
    if (currentUser?.role === 'admin') {
      action();
      return;
    }
    setPinRequest({
      requiredRole: 'admin',
      title: 'Autorización de Administrador',
      subtitle: 'Esta acción requiere PIN de Administrador',
      onSuccess: (user) => {
        setCurrentUser(user);
        setPinRequest(null);
        action();
      },
    });
  };

  const handleTabClick = (item: (typeof NAV_ITEMS)[number]) => {
    if (item.adminOnly && currentUser?.role !== 'admin') {
      requireAdmin(() => setTab(item.id));
      return;
    }
    setTab(item.id);
  };

  const handleOpenDocument = (order: Order, mode: PrintDocMode = 'ticket') => {
    setTicketMode(mode);
    setActiveTicket(order);
  };

  return (
    <div className="h-screen flex flex-col bg-[#0d0d0f] text-zinc-100 overflow-hidden">
      {/* Top Navbar */}
      <header className="h-16 px-2.5 sm:px-4 bg-zinc-950 border-b border-zinc-800/90 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
        {/* Brand */}
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src="/images/logo.jpg"
            alt={settings.business_name || 'Logo POS'}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover border border-red-600/50 shadow-md"
          />
          <div className="hidden lg:block">
            <h1 className="font-black text-sm xl:text-base tracking-tight text-white leading-none whitespace-nowrap">
              {settings.business_name || 'Sistema POS'}
            </h1>
            {(settings.address || settings.phone) && (
              <p className="text-[11px] text-zinc-400 flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
                {settings.address && <span>{settings.address}</span>}
                {settings.address && settings.phone && <span>·</span>}
                {settings.phone && (
                  <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                    <Phone className="w-3 h-3" />
                    {settings.phone}
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav
          aria-label="Navegación principal"
          className="flex items-center justify-center gap-1 min-w-0 flex-1 overflow-x-auto py-1"
        >
          {NAV_ITEMS.map((item) => {
            const { id, label, shortLabel, icon: Icon } = item;
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => handleTabClick(item)}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                title={label}
                className={`px-2 sm:px-2.5 xl:px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer ${
                  active
                    ? 'bg-red-600 text-white shadow-lg shadow-red-600/25'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="hidden md:inline">{shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Status */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={() =>
              setPinRequest({
                title: 'Cambiar Turno / Usuario',
                subtitle: 'Ingresa tu PIN para cambiar de operador',
                onSuccess: (user) => {
                  setCurrentUser(user);
                  setPinRequest(null);
                  if (user.role !== 'admin' && ['cash', 'menu', 'reports', 'settings'].includes(tab)) {
                    setTab('pos');
                  }
                },
              })
            }
            title="Cambiar usuario / PIN"
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border flex items-center gap-1.5 cursor-pointer transition ${
              currentUser?.role === 'admin'
                ? 'bg-amber-950/60 text-amber-300 border-amber-800/60'
                : 'bg-zinc-900 text-zinc-300 border-zinc-700'
            }`}
          >
            {currentUser?.role === 'admin' ? (
              <ShieldCheck className="w-3.5 h-3.5" />
            ) : (
              <UserCheck className="w-3.5 h-3.5" />
            )}
            <span className="hidden xl:inline">{currentUser?.name || 'Bloqueado'}</span>
          </button>

          {currentUser && (
            <button
              onClick={() => {
                clearStoredSession();
                setCurrentUser(null);
                setTab('pos');
              }}
              title="Bloquear pantalla"
              className="px-2 py-1 rounded-full text-[11px] font-bold border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white cursor-pointer"
            >
              Salir
            </button>
          )}

          <button
            onClick={() => handleTabClick(NAV_ITEMS[3])}
            aria-label={registerOpen ? 'Caja abierta' : 'Caja cerrada'}
            title={registerOpen ? 'Caja abierta' : 'Caja cerrada'}
            className={`px-2 sm:px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap cursor-pointer transition ${
              registerOpen
                ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800/60'
                : 'bg-amber-950/70 text-amber-300 border-amber-800/60'
            }`}
          >
            <span className="hidden sm:inline">
              {registerOpen ? '● Caja Abierta' : '○ Caja Cerrada'}
            </span>
            <span className="sm:hidden">{registerOpen ? '●' : '○'}</span>
          </button>
          <span className="hidden lg:inline font-mono-num text-xs font-bold text-zinc-400">
            {clock}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex min-h-0 overflow-hidden">
        {tab === 'pos' && (
          <POSScreen
            products={products}
            settings={settings}
            onOrderCreated={handleOpenDocument}
          />
        )}
        {tab === 'kds' && <KitchenDisplay onPrintDocument={handleOpenDocument} />}
        {tab === 'orders' && (
          <OrdersHistory onViewTicket={handleOpenDocument} requireAdmin={requireAdmin} />
        )}
        {tab === 'cash' && <CashRegisterPanel onStatusChange={refreshRegisterStatus} />}
        {tab === 'menu' && (
          <MenuManager
            products={products}
            settings={settings}
            onRefresh={() => api.getProducts().then(setProducts)}
          />
        )}
        {tab === 'reports' && <ReportsView />}
        {tab === 'settings' && (
          <SettingsView settings={settings} onUpdated={setSettings} />
        )}
      </main>

      {activeTicket && (
        <TicketModal
          order={activeTicket}
          settings={settings}
          initialMode={ticketMode}
          onClose={() => setActiveTicket(null)}
        />
      )}

      {!currentUser && (
        <PinModal
          title={`${settings.business_name || 'Sistema POS'} — Iniciar Sesión`}
          subtitle="Ingresa tu PIN de Cajero o Administrador para operar"
          showDemoPins={settings.show_demo_pins === 'true'}
          onSuccess={(user) => {
            setCurrentUser(user);
            refreshRegisterStatus();
          }}
        />
      )}

      {pinRequest && (
        <PinModal
          title={pinRequest.title}
          subtitle={pinRequest.subtitle}
          requiredRole={pinRequest.requiredRole}
          showDemoPins={settings.show_demo_pins === 'true'}
          onSuccess={pinRequest.onSuccess}
          onCancel={() => setPinRequest(null)}
        />
      )}
    </div>
  );
}

export default App;
