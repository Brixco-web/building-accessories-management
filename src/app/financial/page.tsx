'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { DollarSign, TrendingUp, Package, ShoppingCart, Clock, Wallet, ChevronRight } from 'lucide-react';

type SupplierDebt = {
  id: string;
  name: string;
  balanceOwed: number;
  orderDebt: number;
  amountOwed: number;
};

type FinancialData = {
  totalRevenue: number;
  totalCommission: number;
  totalStockReceived: number;
  inventoryValue: number;
  pendingOrderValue: number;
  pendingOrderCount: number;
  grossMarginPct: number;
  netCashFlow: number;
  totalOutstandingDebt: number;
  suppliersWithDebt: SupplierDebt[];
};

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const YEARS = ['2024', '2025', '2026', '2027'];

const formatGhc = (n: number) =>
  `GH₵ ${n.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function FinancialPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<FinancialData | null>(null);

  useEffect(() => {
    if (status === 'loading') return;
    if (session?.user?.role !== 'OWNER') {
      router.replace('/');
      return;
    }

    let ignore = false;
    setLoading(true);
    fetch(`/api/financial/summary?month=${month}&year=${year}`)
      .then(res => res.ok ? res.json() : null)
      .then(result => {
        if (!ignore) {
          setData(result);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!ignore) {
          setData(null);
          setLoading(false);
        }
      });

    return () => { ignore = true; };
  }, [session, status, month, year, router]);

  const cards = data ? [
    { label: 'Total Revenue', value: formatGhc(data.totalRevenue), icon: ShoppingCart, color: 'text-blue-600 bg-blue-50' },
    { label: 'Commission / Profit', value: formatGhc(data.totalCommission), icon: TrendingUp, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Stock Received (Cost)', value: formatGhc(data.totalStockReceived), icon: Package, color: 'text-amber-600 bg-amber-50' },
    { label: 'Inventory Value', value: formatGhc(data.inventoryValue), icon: DollarSign, color: 'text-violet-600 bg-violet-50' },
    { label: 'Pending Orders', value: `${data.pendingOrderCount} · ${formatGhc(data.pendingOrderValue)}`, icon: Clock, color: 'text-orange-600 bg-orange-50' },
    { label: 'Outstanding Debt', value: formatGhc(data.totalOutstandingDebt), icon: Wallet, color: 'text-red-600 bg-red-50' },
    { label: 'Gross Margin', value: `${data.grossMarginPct.toFixed(1)}%`, icon: TrendingUp, color: 'text-teal-600 bg-teal-50' },
  ] : [];

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Financial Overview</h1>
            <p className="text-sm text-slate-500 mt-0.5">Revenue, profit, inventory value, and outstanding debt</p>
          </div>
          <div className="flex gap-2">
            <select value={month} onChange={e => setMonth(e.target.value)} className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white">
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
            <select value={year} onChange={e => setYear(e.target.value)} className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white">
              {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(7)].map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5 animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-24 mb-3"></div>
                <div className="h-8 bg-gray-200 rounded w-32"></div>
              </div>
            ))}
          </div>
        ) : data ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {cards.map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                  <div className="flex items-center gap-3 mb-3">
                    <div className={`p-2.5 rounded-xl ${color}`}>
                      <Icon size={18} />
                    </div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</p>
                  </div>
                  <p className="text-xl font-bold text-slate-900 font-mono">{value}</p>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-2">Net Cash Flow (Revenue − Stock Received)</h2>
              <p className={`text-3xl font-bold font-mono ${data.netCashFlow >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {formatGhc(data.netCashFlow)}
              </p>
              <p className="text-xs text-slate-400 mt-2">
                Period: {MONTHS[parseInt(month) - 1]} {year}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-red-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-red-50 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl text-red-600 bg-red-50">
                    <Wallet size={18} />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">Outstanding Supplier Debt</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Total owed across all suppliers (current snapshot)</p>
                  </div>
                </div>
                <p className="text-2xl font-bold font-mono text-red-700 shrink-0">{formatGhc(data.totalOutstandingDebt)}</p>
              </div>
              {data.suppliersWithDebt.length === 0 ? (
                <div className="px-5 py-10 text-center text-slate-400 text-sm">No outstanding supplier debt.</div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {data.suppliersWithDebt.map(sup => (
                    <Link
                      key={sup.id}
                      href={`/suppliers/${sup.id}`}
                      className="flex items-center justify-between px-5 py-3.5 hover:bg-red-50/40 transition-colors group"
                    >
                      <div>
                        <p className="font-semibold text-slate-900 group-hover:text-red-700 transition-colors">{sup.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {sup.balanceOwed > 0 && sup.orderDebt > 0
                            ? `${formatGhc(sup.balanceOwed)} balance · ${formatGhc(sup.orderDebt)} from orders`
                            : sup.orderDebt > 0
                              ? `${formatGhc(sup.orderDebt)} from open orders`
                              : `${formatGhc(sup.balanceOwed)} recorded balance`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold font-mono text-red-700">{formatGhc(sup.amountOwed)}</span>
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-red-400" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
              <div className="px-5 py-3 bg-slate-50 border-t border-gray-100 text-right">
                <Link href="/suppliers" className="text-xs font-semibold text-blue-600 hover:text-blue-800">
                  Manage suppliers →
                </Link>
              </div>
            </div>
          </>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-slate-400">
            Unable to load financial data.
          </div>
        )}
      </div>
    </AppShell>
  );
}
