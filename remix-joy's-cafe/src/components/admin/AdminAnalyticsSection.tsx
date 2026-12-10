import { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw, TrendingUp } from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface AdminAnalyticsSectionProps {
  token: string;
  refreshKey?: number;
}

interface AnalyticsPayload {
  summary: {
    todayCollectedSales: number;
    yesterdayCollectedSales: number;
    weeklyCollectedSales: number;
    monthlyCollectedSales: number;
    totalCollectedRevenue: number;
    totalPaidOrders: number;
    pendingUnpaidAmount: number;
    averageOrderValue: number;
    filteredRevenue: number;
    filteredPaidCount: number;
  };
  bestSellingFoods: Array<{ name: string; category: string; quantity: number; revenue: number }>;
  leastSellingFoods: Array<{ name: string; category: string; quantity: number; revenue: number }>;
  categorySales: Array<{ category: string; revenue: number; quantity: number }>;
  dailyTrends: Array<{ date: string; revenue: number; orders: number }>;
  monthlyTrends: Array<{ month: string; revenue: number; orders: number }>;
}

export function AdminAnalyticsSection({ token, refreshKey = 0 }: AdminAnalyticsSectionProps) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (dateFrom) qs.set('dateFrom', dateFrom);
      if (dateTo) qs.set('dateTo', dateTo);
      const queryStr = qs.toString();
      const res = await apiRequest<AnalyticsPayload>(
        `/api/admin/analytics${queryStr ? `?${queryStr}` : ''}`,
        { token },
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, token]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics, refreshKey]);

  const handleExportCsv = async (
    type: 'daily' | 'weekly' | 'monthly' | 'orders' | 'food_sales',
  ) => {
    setDownloading(type);
    setError('');
    try {
      const csvContent = await apiRequest<string>(
        `/api/admin/reports/export?type=${encodeURIComponent(type)}`,
        { token },
      );
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `joys-cafe-${type}-report-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export CSV.');
    } finally {
      setDownloading(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="bg-white rounded-xl border border-[#711B2B]/12 p-10 text-center text-sm text-[#292323]/65">
        Calculating collected revenue and sales trends...
      </div>
    );
  }

  const maxDailyRev = Math.max(1, ...(data?.dailyTrends.map((d) => d.revenue) ?? [1]));
  const maxMonthlyRev = Math.max(1, ...(data?.monthlyTrends.map((m) => m.revenue) ?? [1]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#292323]">
            Sales Reports &amp; Revenue Analytics
          </h2>
          <p className="text-xs text-[#292323]/65">
            Only confirmed Paid and non-Cancelled orders are counted toward collected sales revenue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Filter start date"
            className="px-3 py-1.5 rounded-lg border border-[#711B2B]/20 text-xs font-mono-num bg-white"
          />
          <span className="text-xs text-[#292323]/55">to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Filter end date"
            className="px-3 py-1.5 rounded-lg border border-[#711B2B]/20 text-xs font-mono-num bg-white"
          />
          <button
            type="button"
            onClick={() => void loadAnalytics()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#711B2B]/20 bg-white text-xs font-semibold text-[#711B2B] hover:bg-[#FFF5E9] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-900">
          {error}
        </div>
      )}

      {data && (
        <>
          {/* Revenue KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-[#711B2B]/12 p-5">
              <p className="text-xs text-[#292323]/60">Today&apos;s Collected Sales</p>
              <p className="font-mono-num text-2xl font-bold text-[#711B2B] mt-1">
                ₹{data.summary.todayCollectedSales.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-[#292323]/55 mt-1 font-mono-num">
                Yesterday: ₹{data.summary.yesterdayCollectedSales.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-[#711B2B]/12 p-5">
              <p className="text-xs text-[#292323]/60">Last 7 Days Revenue</p>
              <p className="font-mono-num text-2xl font-bold text-[#292323] mt-1">
                ₹{data.summary.weeklyCollectedSales.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-[#292323]/55 mt-1 font-mono-num">
                This Month: ₹{data.summary.monthlyCollectedSales.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-[#711B2B]/12 p-5">
              <p className="text-xs text-[#292323]/60">Total Collected Revenue</p>
              <p className="font-mono-num text-2xl font-bold text-emerald-700 mt-1">
                ₹{data.summary.totalCollectedRevenue.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-[#292323]/55 mt-1 font-mono-num">
                {data.summary.totalPaidOrders} Paid Orders · Avg ₹{data.summary.averageOrderValue}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-amber-300/60 bg-amber-50/35 p-5">
              <p className="text-xs text-amber-900/75">Pending Pay at Counter</p>
              <p className="font-mono-num text-2xl font-bold text-amber-800 mt-1">
                ₹{data.summary.pendingUnpaidAmount.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-amber-900/65 mt-1">
                Excluded from revenue until confirmed
              </p>
            </div>
          </div>

          {/* CSV Exports */}
          <div className="bg-white rounded-xl border border-[#711B2B]/12 p-5">
            <h3 className="font-semibold text-sm text-[#292323] mb-3">
              Download Accounting &amp; Sales Reports (CSV)
            </h3>
            <div className="flex flex-wrap gap-2.5">
              {(
                [
                  { id: 'daily', label: 'Daily Paid Sales' },
                  { id: 'weekly', label: 'Weekly Paid Sales' },
                  { id: 'monthly', label: 'Monthly Paid Sales' },
                  { id: 'orders', label: 'All Orders Ledger' },
                  { id: 'food_sales', label: 'Food Item Breakdown' },
                ] as const
              ).map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  disabled={downloading !== null}
                  onClick={() => void handleExportCsv(btn.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#711B2B]/20 bg-[#FFF5E9]/50 text-xs font-semibold text-[#711B2B] hover:bg-[#FFF5E9] disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloading === btn.id ? 'Exporting...' : btn.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Daily 14-Day Sales Trend */}
            <div className="bg-white rounded-xl border border-[#711B2B]/12 p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-sm text-[#292323] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#711B2B]" />
                  14-Day Daily Revenue Trend
                </h3>
                <span className="text-xs text-[#292323]/55">Paid orders</span>
              </div>
              <div className="h-44 flex items-end gap-1.5 pt-4 border-b border-[#292323]/10">
                {data.dailyTrends.map((d) => {
                  const pct = Math.max(4, Math.round((d.revenue / maxDailyRev) * 100));
                  return (
                    <div
                      key={d.date}
                      className="flex-1 flex flex-col items-center justify-end h-full group relative"
                      title={`${d.date}: ₹${d.revenue} (${d.orders} orders)`}
                    >
                      <span className="hidden group-hover:block absolute -top-6 bg-[#292323] text-white text-[10px] font-mono-num px-1.5 py-0.5 rounded whitespace-nowrap z-10">
                        ₹{d.revenue}
                      </span>
                      <div
                        style={{ height: `${pct}%` }}
                        className="w-full rounded-t bg-[#711B2B] hover:bg-[#C7A36A] transition-colors"
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between text-[10px] font-mono-num text-[#292323]/55 mt-2">
                <span>{data.dailyTrends[0]?.date.slice(5)}</span>
                <span>{data.dailyTrends[data.dailyTrends.length - 1]?.date.slice(5)}</span>
              </div>
            </div>

            {/* Monthly 6-Month Revenue */}
            <div className="bg-white rounded-xl border border-[#711B2B]/12 p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-sm text-[#292323]">
                  6-Month Monthly Revenue
                </h3>
                <span className="text-xs text-[#292323]/55 font-mono-num">
                  Filtered: ₹{data.summary.filteredRevenue.toLocaleString('en-IN')} (
                  {data.summary.filteredPaidCount})
                </span>
              </div>
              <div className="h-44 flex items-end gap-3 pt-4 border-b border-[#292323]/10">
                {data.monthlyTrends.map((m) => {
                  const pct = Math.max(6, Math.round((m.revenue / maxMonthlyRev) * 100));
                  return (
                    <div
                      key={m.month}
                      className="flex-1 flex flex-col items-center justify-end h-full group relative"
                      title={`${m.month}: ₹${m.revenue} (${m.orders} orders)`}
                    >
                      <span className="text-[10px] font-mono-num text-[#292323]/70 mb-1">
                        ₹{m.revenue}
                      </span>
                      <div
                        style={{ height: `${pct}%` }}
                        className="w-full max-w-[44px] rounded-t bg-[#C7A36A] hover:bg-[#711B2B] transition-colors"
                      />
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-6 text-center text-[10px] font-mono-num text-[#292323]/65 mt-2">
                {data.monthlyTrends.map((m) => (
                  <span key={m.month}>{m.month}</span>
                ))}
              </div>
            </div>
          </div>

          {/* Category & Best/Least Selling Items */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl border border-[#711B2B]/12 p-5">
              <h3 className="font-semibold text-sm text-[#292323] mb-3">
                Category-Wise Revenue
              </h3>
              {data.categorySales.length === 0 ? (
                <p className="text-xs text-[#292323]/60">No paid orders in selected range.</p>
              ) : (
                <div className="space-y-3">
                  {data.categorySales.map((cat) => (
                    <div key={cat.category} className="text-xs">
                      <div className="flex justify-between font-medium mb-1">
                        <span>{cat.category}</span>
                        <span className="font-mono-num font-semibold text-[#711B2B]">
                          ₹{cat.revenue.toLocaleString('en-IN')} ({cat.quantity} sold)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#FFF5E9] overflow-hidden">
                        <div
                          className="h-full bg-[#711B2B]"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                (cat.revenue /
                                  Math.max(1, data.categorySales[0]?.revenue || 1)) *
                                  100,
                              ),
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-[#711B2B]/12 p-5">
              <h3 className="font-semibold text-sm text-[#292323] mb-3">
                Best-Selling Dishes
              </h3>
              {data.bestSellingFoods.length === 0 ? (
                <p className="text-xs text-[#292323]/60">No paid food sales recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#292323]/8">
                  {data.bestSellingFoods.map((item) => (
                    <div key={item.name} className="py-2 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-[#292323]">{item.name}</p>
                        <p className="text-[11px] text-[#292323]/55">{item.category}</p>
                      </div>
                      <div className="text-right font-mono-num">
                        <p className="font-semibold text-[#711B2B]">{item.quantity} sold</p>
                        <p className="text-[11px] text-[#292323]/60">₹{item.revenue}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-[#711B2B]/12 p-5">
              <h3 className="font-semibold text-sm text-[#292323] mb-3">
                Lowest-Volume Paid Dishes
              </h3>
              {data.leastSellingFoods.length === 0 ? (
                <p className="text-xs text-[#292323]/60">No paid food sales recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#292323]/8">
                  {data.leastSellingFoods.map((item) => (
                    <div key={item.name} className="py-2 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-[#292323]">{item.name}</p>
                        <p className="text-[11px] text-[#292323]/55">{item.category}</p>
                      </div>
                      <div className="text-right font-mono-num">
                        <p className="font-semibold text-[#292323]">{item.quantity} sold</p>
                        <p className="text-[11px] text-[#292323]/60">₹{item.revenue}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
