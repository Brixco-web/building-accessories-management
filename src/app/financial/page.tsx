'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import AddOtherExpenseModal from '@/components/AddOtherExpenseModal';
import ActionButton from '@/components/ActionButton';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys, staleTimes } from '@/lib/api/query-keys';
import ReportModal from '@/components/ReportModal';
import { DollarSign, TrendingUp, Package, ShoppingCart, Clock, Wallet, ChevronRight, Receipt, Plus, Trash2, FileText, Users, Banknote } from 'lucide-react';

type SupplierDebt = {
  id: string;
  name: string;
  balanceOwed: number;
  orderDebt: number;
  amountOwed: number;
};

type OtherExpense = {
  id: string;
  label: string;
  amount: number;
  notes: string | null;
  expenseDate: string;
  createdBy: { fullName: string } | null;
};

type CustomerDebt = {
  id: string;
  name: string;
  phone: string | null;
  balanceOwed: number;
};

type SupplierDeposit = {
  id: string;
  name: string;
  depositBalance: number;
};

type FinancialData = {
  totalRevenue: number;
  totalCommission: number;
  totalStockReceived: number;
  totalOtherExpenses: number;
  otherExpenses: OtherExpense[];
  inventoryValue: number;
  pendingOrderValue: number;
  pendingOrderCount: number;
  grossMarginPct: number;
  netCashFlow: number;
  totalOutstandingDebt: number;
  suppliersWithDebt: SupplierDebt[];
  totalCustomerDebt: number;
  customersWithDebt: CustomerDebt[];
  totalSupplierDeposits: number;
  suppliersWithDeposits: SupplierDeposit[];
};

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const YEARS = ['2024', '2025', '2026', '2027'];

const formatGhc = (n: number) =>
  `GH₵ ${n.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function FinancialPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const monthNum = parseInt(month);
  const yearNum = parseInt(year);

  const { data, isLoading: loading, error } = useQuery({
    queryKey: queryKeys.financial(monthNum, yearNum),
    queryFn: async (): Promise<FinancialData> => {
      const res = await fetch(`/api/financial/summary?month=${month}&year=${year}`);
      if (res.status === 403) {
        router.replace('/');
        throw new Error('Forbidden');
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { error?: string }).error || `Failed to load financial data (${res.status})`);
      }
      const result = await res.json();
      return {
        ...result,
        totalOtherExpenses: result.totalOtherExpenses ?? 0,
        otherExpenses: result.otherExpenses ?? [],
      };
    },
    staleTime: staleTimes.default,
  });

  const refreshFinancialData = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.financial(monthNum, yearNum) });
  };

  const handleDeleteExpense = async (id: string, label: string) => {
    if (!confirm(`Delete expense "${label}"?`)) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/other-expenses/${id}`, { method: 'DELETE' });
      if (res.ok) refreshFinancialData();
      else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Failed to delete expense');
      }
    } finally {
      setDeletingId(null);
    }
  };

  const cards = data ? [
    { label: 'Total Revenue', value: formatGhc(data.totalRevenue), icon: ShoppingCart, color: 'text-blue-600 bg-blue-50' },
    { label: 'Commission / Profit', value: formatGhc(data.totalCommission), icon: TrendingUp, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Stock Received (Cost)', value: formatGhc(data.totalStockReceived), icon: Package, color: 'text-amber-600 bg-amber-50' },
    { label: 'Other Expenses', value: formatGhc(data.totalOtherExpenses), icon: Receipt, color: 'text-violet-600 bg-violet-50' },
    { label: 'Inventory Value', value: formatGhc(data.inventoryValue), icon: DollarSign, color: 'text-indigo-600 bg-indigo-50' },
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
          <div className="flex flex-wrap items-center gap-2">
            <select value={month} onChange={e => setMonth(e.target.value)} className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white">
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
            <select value={year} onChange={e => setYear(e.target.value)} className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white">
              {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <button
              type="button"
              onClick={() => setIsReportModalOpen(true)}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-xl font-bold transition-all shadow-sm flex items-center gap-2"
            >
              <FileText size={16} />
              Generate PDF Report
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl sm:rounded-2xl border border-gray-100 p-3 sm:p-5 animate-pulse">
                <div className="h-3 sm:h-4 bg-gray-200 rounded w-16 sm:w-24 mb-2 sm:mb-3"></div>
                <div className="h-5 sm:h-8 bg-gray-200 rounded w-20 sm:w-32"></div>
              </div>
            ))}
          </div>
        ) : data ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
              {cards.map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="bg-white rounded-xl sm:rounded-2xl border border-gray-100 p-3 sm:p-5 shadow-sm flex flex-col justify-between">
                  <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
                    <div className={`p-1.5 sm:p-2.5 rounded-lg sm:rounded-xl shrink-0 ${color}`}>
                      <Icon className="w-3.5 h-3.5 sm:w-[18px] sm:h-[18px]" />
                    </div>
                    <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 line-clamp-1 leading-tight">{label}</p>
                  </div>
                  <p className="text-sm sm:text-xl font-bold text-slate-900 font-mono tracking-tight">{value}</p>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-2">
                Net Cash Flow (Revenue − Stock Received − Other Expenses)
              </h2>
              <p className={`text-3xl font-bold font-mono ${data.netCashFlow >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {formatGhc(data.netCashFlow)}
              </p>
              <p className="text-xs text-slate-400 mt-2">
                Period: {MONTHS[parseInt(month) - 1]} {year}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-violet-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-violet-50 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl text-violet-600 bg-violet-50">
                    <Receipt size={18} />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">Other Expenses</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Rent, utilities, transport, and other shop costs</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <p className="text-2xl font-bold font-mono text-violet-700">{formatGhc(data.totalOtherExpenses)}</p>
                  <ActionButton
                    onClick={() => setShowAddExpense(true)}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-violet-600 hover:bg-violet-700 rounded-xl shadow-sm"
                  >
                    <Plus size={14} /> Add
                  </ActionButton>
                </div>
              </div>
              {data.otherExpenses.length === 0 ? (
                <div className="px-5 py-10 text-center text-slate-400 text-sm">
                  No other expenses recorded for this period.
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {data.otherExpenses.map(exp => (
                    <div key={exp.id} className="flex items-center justify-between px-5 py-3.5 hover:bg-violet-50/30 transition-colors">
                      <div>
                        <p className="font-semibold text-slate-900">{exp.label}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {new Date(exp.expenseDate).toLocaleDateString('en-GH', { day: 'numeric', month: 'short', year: 'numeric' })}
                          {exp.notes ? ` · ${exp.notes}` : ''}
                          {exp.createdBy ? ` · ${exp.createdBy.fullName}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold font-mono text-violet-700">{formatGhc(exp.amount)}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteExpense(exp.id, exp.label)}
                          disabled={deletingId === exp.id}
                          className="p-2 text-slate-400 hover:text-red-500 disabled:opacity-50"
                          title="Delete expense"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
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

            <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-emerald-50 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl text-emerald-600 bg-emerald-50">
                    <Banknote size={18} />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">Deposits With Suppliers</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Money given for future goods — they still owe us this stock</p>
                  </div>
                </div>
                <p className="text-2xl font-bold font-mono text-emerald-700 shrink-0">{formatGhc(data.totalSupplierDeposits ?? 0)}</p>
              </div>
              {(data.suppliersWithDeposits ?? []).length === 0 ? (
                <div className="px-5 py-10 text-center text-slate-400 text-sm">No supplier deposits outstanding.</div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {(data.suppliersWithDeposits ?? []).map(s => (
                    <Link
                      key={s.id}
                      href={`/suppliers/${s.id}`}
                      className="flex items-center justify-between px-5 py-3.5 hover:bg-emerald-50/40 transition-colors group"
                    >
                      <p className="font-semibold text-slate-900 group-hover:text-emerald-700 transition-colors">{s.name}</p>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold font-mono text-emerald-700">{formatGhc(s.depositBalance)}</span>
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-400" />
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

            <div className="bg-white rounded-2xl border border-rose-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-rose-50 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl text-rose-600 bg-rose-50">
                    <Users size={18} />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">Customers Owing Us</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Credit and half-payment balances still outstanding</p>
                  </div>
                </div>
                <p className="text-2xl font-bold font-mono text-rose-700 shrink-0">{formatGhc(data.totalCustomerDebt ?? 0)}</p>
              </div>
              {(data.customersWithDebt ?? []).length === 0 ? (
                <div className="px-5 py-10 text-center text-slate-400 text-sm">No customers currently owe money.</div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {(data.customersWithDebt ?? []).map(c => (
                    <Link
                      key={c.id}
                      href={`/customers/${c.id}`}
                      className="flex items-center justify-between px-5 py-3.5 hover:bg-rose-50/40 transition-colors group"
                    >
                      <p className="font-semibold text-slate-900 group-hover:text-rose-700 transition-colors">{c.name}</p>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold font-mono text-rose-700">{formatGhc(c.balanceOwed)}</span>
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-rose-400" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
              <div className="px-5 py-3 bg-slate-50 border-t border-gray-100 text-right">
                <Link href="/customers" className="text-xs font-semibold text-blue-600 hover:text-blue-800">
                  Manage customers →
                </Link>
              </div>
            </div>
          </>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-slate-400">
            {error?.message || 'Unable to load financial data.'}
          </div>
        )}
      </div>

      <AddOtherExpenseModal
        open={showAddExpense}
        month={month}
        year={year}
        onClose={() => setShowAddExpense(false)}
        onComplete={refreshFinancialData}
      />

      <ReportModal
        open={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        initialMonth={month}
        initialYear={year}
      />
    </AppShell>
  );
}
