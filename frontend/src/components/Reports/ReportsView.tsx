import { useEffect, useState } from 'react';
import {
  BarChart3,
  DollarSign,
  Percent,
  Save,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { api } from '../../api/client';
import type { DailyStats } from '../../types/pos';

export function ReportsView() {
  const [stats, setStats] = useState<DailyStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [fixedExpenseInput, setFixedExpenseInput] = useState('0');
  const [savingExpense, setSavingExpense] = useState(false);

  const loadStats = async () => {
    setLoading(true);
    try {
      const data = await api.getStats();
      setStats(data);
      setFixedExpenseInput(String(data.fixedDailyExpenses || 0));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleSaveFixedExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingExpense(true);
    try {
      await api.updateSettings({
        daily_fixed_expenses: String(Math.max(0, Number(fixedExpenseInput || 0))),
      });
      await loadStats();
    } finally {
      setSavingExpense(false);
    }
  };

  if (loading || !stats) {
    return <div className="p-6 text-zinc-400 text-sm">Cargando estadísticas del día...</div>;
  }

  const maxHourly = Math.max(1, ...stats.hourlySales.map((h) => h.amount));

  return (
    <div className="flex-1 p-6 overflow-y-auto space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
          <BarChart3 className="w-6 h-6 text-amber-400" />
          Reportes y Rentabilidad ({stats.date})
        </h2>
        <p className="text-sm text-zinc-400">
          Ventas, costos de insumos, utilidad bruta, utilidad neta y margen por producto
        </p>
      </div>

      {/* Main Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-zinc-400 text-xs uppercase font-semibold">
            <span>Ventas Netas</span>
            <DollarSign className="w-4 h-4 text-amber-400" />
          </div>
          <p className="font-mono-num text-3xl font-black text-amber-400 mt-2">
            ${stats.totalSales.toFixed(2)}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1">
            {stats.totalOrders} órdenes · Ticket prom: ${stats.avgTicket.toFixed(2)}
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-zinc-400 text-xs uppercase font-semibold">
            <span>Costo de Insumos</span>
            <ShoppingBag className="w-4 h-4 text-red-400" />
          </div>
          <p className="font-mono-num text-3xl font-black text-red-400 mt-2">
            ${stats.totalCost.toFixed(2)}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1">
            Descuentos hoy: ${stats.totalDiscounts.toFixed(2)}
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-zinc-400 text-xs uppercase font-semibold">
            <span>Utilidad Bruta</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="font-mono-num text-3xl font-black text-emerald-400 mt-2">
            ${stats.grossProfit.toFixed(2)}
          </p>
          <p className="text-xs font-mono-num font-bold text-emerald-300 mt-1 flex items-center gap-1">
            <Percent className="w-3 h-3" />
            Margen Bruto: {stats.grossMarginPct.toFixed(1)}%
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-zinc-400 text-xs uppercase font-semibold">
            <span>Utilidad Neta</span>
            {stats.netProfit >= 0 ? (
              <TrendingUp className="w-4 h-4 text-sky-400" />
            ) : (
              <TrendingDown className="w-4 h-4 text-red-400" />
            )}
          </div>
          <p
            className={`font-mono-num text-3xl font-black mt-2 ${
              stats.netProfit >= 0 ? 'text-sky-400' : 'text-red-400'
            }`}
          >
            ${stats.netProfit.toFixed(2)}
          </p>
          <p className="text-xs font-mono-num font-bold text-sky-300 mt-1 flex items-center gap-1">
            <Percent className="w-3 h-3" />
            Margen Neto: {stats.netMarginPct.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Operating Expenses Breakdown for Net Profit */}
      <form
        onSubmit={handleSaveFixedExpense}
        className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <h3 className="font-bold text-sm text-white">Gastos Operativos del Día (para Utilidad Neta)</h3>
          <p className="text-xs text-zinc-400">
            Retiros de caja hoy:{' '}
            <span className="font-mono-num font-bold text-red-400">
              ${stats.cashWithdrawals.toFixed(2)}
            </span>{' '}
            + Gasto fijo diario:{' '}
            <span className="font-mono-num font-bold text-amber-400">
              ${stats.fixedDailyExpenses.toFixed(2)}
            </span>{' '}
            = Total gastos:{' '}
            <span className="font-mono-num font-bold text-white">
              ${stats.totalExpenses.toFixed(2)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs text-zinc-400 whitespace-nowrap">
            Gasto fijo diario ($):
          </label>
          <input
            type="number"
            min="0"
            step="10"
            value={fixedExpenseInput}
            onChange={(e) => setFixedExpenseInput(e.target.value)}
            placeholder="Renta, nómina, gas..."
            className="w-32 px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm font-mono-num text-white focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            disabled={savingExpense}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {savingExpense ? 'Guardando...' : 'Aplicar'}
          </button>
        </div>
      </form>

      {/* Product Profitability Table */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-800 bg-zinc-950 font-bold text-sm text-white">
          Rentabilidad por Producto Vendido Hoy
        </div>
        {stats.topProducts.length === 0 ? (
          <p className="p-5 text-xs text-zinc-500">Aún no hay ventas registradas hoy.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-950/60 text-zinc-400 text-xs uppercase border-b border-zinc-800">
                <tr>
                  <th className="px-4 py-2.5">Producto</th>
                  <th className="px-4 py-2.5">Uds</th>
                  <th className="px-4 py-2.5">Venta Total</th>
                  <th className="px-4 py-2.5">Costo Total</th>
                  <th className="px-4 py-2.5">Utilidad Bruta</th>
                  <th className="px-4 py-2.5">Margen %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {stats.topProducts.map((p) => (
                  <tr key={p.name} className="hover:bg-zinc-800/30">
                    <td className="px-4 py-2.5 font-semibold text-zinc-100">{p.name}</td>
                    <td className="px-4 py-2.5 font-mono-num text-zinc-300">{p.qty}</td>
                    <td className="px-4 py-2.5 font-mono-num text-amber-400 font-bold">
                      ${p.revenue.toFixed(2)}
                    </td>
                    <td className="px-4 py-2.5 font-mono-num text-zinc-400">
                      ${p.cost.toFixed(2)}
                    </td>
                    <td className="px-4 py-2.5 font-mono-num text-emerald-400 font-bold">
                      ${p.profit.toFixed(2)}
                    </td>
                    <td className="px-4 py-2.5 font-mono-num font-bold text-zinc-200">
                      {p.marginPct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment Methods & Hourly */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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
  );
}
