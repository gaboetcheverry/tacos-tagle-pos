import { useEffect, useState } from 'react';
import { BarChart3, DollarSign, ShoppingBag, TrendingUp } from 'lucide-react';
import { api } from '../../api/client';
import type { DailyStats } from '../../types/pos';

export function ReportsView() {
  const [stats, setStats] = useState<DailyStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getStats()
      .then(setStats)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !stats) {
    return <div className="p-6 text-zinc-400 text-sm">Cargando estadísticas del día...</div>;
  }

  const maxHourly = Math.max(1, ...stats.hourlySales.map((h) => h.amount));

  return (
    <div className="flex-1 p-6 overflow-y-auto space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
          <BarChart3 className="w-6 h-6 text-amber-400" />
          Reportes del Día ({stats.date})
        </h2>
        <p className="text-sm text-zinc-400">
          Resumen de ventas, ticket promedio y productos más vendidos
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-zinc-400 text-xs uppercase font-semibold">
            <span>Venta Total Hoy</span>
            <DollarSign className="w-4 h-4 text-amber-400" />
          </div>
          <p className="font-mono-num text-3xl font-black text-amber-400 mt-2">
            ${stats.totalSales.toFixed(2)}
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-zinc-400 text-xs uppercase font-semibold">
            <span>Órdenes Completadas</span>
            <ShoppingBag className="w-4 h-4 text-red-400" />
          </div>
          <p className="font-mono-num text-3xl font-black text-white mt-2">
            {stats.totalOrders}
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-zinc-400 text-xs uppercase font-semibold">
            <span>Ticket Promedio</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="font-mono-num text-3xl font-black text-emerald-400 mt-2">
            ${stats.avgTicket.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Products */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <h3 className="font-bold text-white text-sm">Productos Más Vendidos</h3>
          {stats.topProducts.length === 0 ? (
            <p className="text-xs text-zinc-500">Aún no hay ventas registradas hoy.</p>
          ) : (
            <div className="space-y-3">
              {stats.topProducts.map((p, idx) => (
                <div key={p.name} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-zinc-800 text-zinc-300 text-xs font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span className="font-medium text-zinc-100">{p.name}</span>
                  </div>
                  <div className="text-right font-mono-num">
                    <span className="text-zinc-300 font-bold mr-3">{p.qty} uds</span>
                    <span className="text-amber-400 font-bold">${p.revenue.toFixed(2)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Payment Methods & Hourly */}
        <div className="space-y-6">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-white text-sm">Desglose por Método de Pago</h3>
            <div className="grid grid-cols-3 gap-3">
              {Object.entries(stats.byPayment).map(([method, amount]) => (
                <div key={method} className="bg-zinc-950 border border-zinc-800 rounded-xl p-3">
                  <p className="text-xs text-zinc-400">{method}</p>
                  <p className="font-mono-num font-bold text-base text-white mt-1">
                    ${amount.toFixed(2)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-white text-sm">Ventas por Hora</h3>
            {stats.hourlySales.length === 0 ? (
              <p className="text-xs text-zinc-500">Sin datos horarios aún.</p>
            ) : (
              <div className="space-y-2">
                {stats.hourlySales.map((h) => (
                  <div key={h.hour} className="flex items-center gap-3 text-xs">
                    <span className="w-12 font-mono-num text-zinc-400">{h.hour}</span>
                    <div className="flex-1 h-5 bg-zinc-950 rounded-lg overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-red-600 to-amber-500 rounded-lg"
                        style={{ width: `${Math.max(4, (h.amount / maxHourly) * 100)}%` }}
                      />
                    </div>
                    <span className="w-20 text-right font-mono-num font-bold text-zinc-200">
                      ${h.amount.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
