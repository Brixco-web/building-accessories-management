"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Package, TrendingUp, Truck, ShoppingCart, AlertTriangle, X } from "lucide-react";
import { fetchJson } from "@/lib/api/client";
import { queryKeys, staleTimes } from "@/lib/api/query-keys";

interface DashboardData {
  totalItems: number;
  totalStockValue: number;
  totalSuppliers: number;
  currentMonthStockIn: number;
  previousMonthStockIn: number;
  currentMonthSales: number;
  previousMonthSales: number;

  lowStockItems: { id: string; name: string; quantity: number; minThreshold: number; unit: string }[];
  recentStockIns: { id: string; referenceNumber: string; supplier?: { name: string } | null; receivedDate: string; totalCost: number; itemCount?: number; _count?: { items: number } }[];
}

function GlowBar({ value, max, color }: { value: number; max: number; color: "green" | "amber" }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  const colors = {
    green: {
      bar: "bg-emerald-500",
      glow: "shadow-[0_0_10px_2px_rgba(16,185,129,0.5)]",
    },
    amber: {
      bar: "bg-amber-500",
      glow: "shadow-[0_0_10px_2px_rgba(245,158,11,0.5)]",
    },
  };
  const c = colors[color];

  return (
    <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden relative">
      <div
        className={`h-full rounded-full transition-all duration-700 ease-out ${c.bar} ${c.glow}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function SkeletonCard() {
  return <div className="bg-white rounded-2xl border border-gray-100 p-5 h-28 animate-pulse bg-gray-100" />;
}

const fmt = (n: number) =>
  `GH₵ ${n.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDate = (d: string) => {
  if (!d) return "-";
  try {
    return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return "-";
  }
};

export default function OwnerDashboard() {
  const [showLowStockModal, setShowLowStockModal] = useState(false);
  const [hoverLowStock, setHoverLowStock] = useState(false);

  const { data, isLoading: loading } = useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => fetchJson<DashboardData>("/api/dashboard"),
    staleTime: staleTimes.dashboard,
  });

  const now = new Date();
  const monthName = now.toLocaleString("default", { month: "long" });
  const year = now.getFullYear();

  const stockInMax = Math.max(data?.previousMonthStockIn ?? 0, data?.currentMonthStockIn ?? 1);
  const salesMax = Math.max(data?.previousMonthSales ?? 0, data?.currentMonthSales ?? 1);
  const stockInPct = stockInMax > 0 ? Math.round(((data?.currentMonthStockIn ?? 0) / stockInMax) * 100) : 0;
  const salesPct = salesMax > 0 ? Math.round(((data?.currentMonthSales ?? 0) / salesMax) * 100) : 0;

  const metricCards = [
    {
      label: "Total Items in Shop",
      value: loading ? "—" : `${data?.totalItems ?? 0} items`,
      icon: Package,
      color: "bg-slate-100 text-slate-700",
    },
    {
      label: "Total Stock Value",
      value: loading ? "—" : fmt(data?.totalStockValue ?? 0),
      icon: TrendingUp,
      color: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Sales This Month",
      value: loading ? "—" : fmt(data?.currentMonthSales ?? 0),
      icon: ShoppingCart,
      color: "bg-amber-50 text-amber-700",
    },
    {
      label: "Active Suppliers",
      value: loading ? "—" : `${data?.totalSuppliers ?? 0} suppliers`,
      icon: Truck,
      color: "bg-blue-50 text-blue-700",
    },
  ];

  const recentStockIns = data?.recentStockIns ?? [];

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-serif font-bold text-slate-900">Owner Dashboard</h2>
        <p className="text-sm text-slate-500">{monthName} {year} — Full shop overview</p>
      </div>

      {/* Top Section: Metric Cards + Monthly Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-6">
        {/* Left: 4 Metric Cards in 2x2 grid */}
        <div className="xl:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
            : metricCards.map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                  <div className="flex items-start justify-between mb-3">
                    <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</p>
                    <div className={`p-2 rounded-xl ${color}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="text-xl font-bold text-slate-900 font-mono">{value}</p>
                </div>
              ))}
        </div>

        {/* Right: Glowing Monthly Activity Panel */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex flex-col">
          <h3 className="text-xs font-bold text-slate-600 uppercase tracking-widest mb-4">
            {monthName} {year} — Activity
          </h3>

          {/* Stock-In Bar */}
          <div className="mb-5">
            <div className="flex items-baseline justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-700">Stock-In Received</span>
              <span className="text-xs font-bold text-emerald-600 font-mono">
                {loading ? "—" : fmt(data?.currentMonthStockIn ?? 0)}
              </span>
            </div>
            <GlowBar value={data?.currentMonthStockIn ?? 0} max={stockInMax} color="green" />
            <p className="text-xs text-slate-400 mt-1 text-right">{stockInPct}% vs last month</p>
          </div>

          {/* Sales Bar */}
          <div className="mb-5">
            <div className="flex items-baseline justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-700">Sales / Dispatched</span>
              <span className="text-xs font-bold text-amber-600 font-mono">
                {loading ? "—" : fmt(data?.currentMonthSales ?? 0)}
              </span>
            </div>
            <GlowBar value={data?.currentMonthSales ?? 0} max={salesMax} color="amber" />
            <p className="text-xs text-slate-400 mt-1 text-right">{salesPct}% vs last month</p>
          </div>

          {/* Low Stock Indicator */}
          <div className="mt-auto pt-4 border-t border-gray-100">
            {loading ? (
              <div className="h-6 bg-gray-100 rounded animate-pulse" />
            ) : (data?.lowStockItems?.length ?? 0) > 0 ? (
              <div
                className="relative"
                onMouseEnter={() => setHoverLowStock(true)}
                onMouseLeave={() => setHoverLowStock(false)}
              >
                {hoverLowStock && (
                  <div className="absolute bottom-full left-0 right-0 mb-2 z-20 bg-white border border-rose-200 rounded-xl shadow-lg p-3 max-h-52 overflow-y-auto">
                    <p className="text-[10px] font-bold text-rose-600 uppercase tracking-wider mb-2">
                      Items running low
                    </p>
                    <ul className="space-y-1.5">
                      {data!.lowStockItems.map((item) => (
                        <li key={item.id} className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-slate-800 truncate">{item.name}</span>
                          <span
                            className={`shrink-0 font-mono font-semibold ${
                              item.quantity === 0 ? "text-rose-600" : "text-amber-600"
                            }`}
                          >
                            {item.quantity} / {item.minThreshold} {item.unit}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="text-[10px] text-slate-400 mt-2 pt-2 border-t border-gray-100">
                      Click for full details
                    </p>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setShowLowStockModal(true)}
                  className="flex items-center gap-2 w-full text-left rounded-xl px-3 py-2 -mx-1 border border-transparent hover:border-rose-200 hover:bg-rose-50 hover:shadow-sm cursor-pointer transition-all group"
                >
                  <AlertTriangle className="h-4 w-4 text-rose-500 flex-shrink-0 group-hover:scale-110 transition-transform" />
                  <span className="text-xs text-rose-600 font-semibold group-hover:text-rose-700 group-hover:underline underline-offset-2">
                    {data!.lowStockItems.length} item{data!.lowStockItems.length > 1 ? "s" : ""} running low — hover or click to view
                  </span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-xs text-emerald-600 font-medium">All stock levels healthy</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {showLowStockModal && (data?.lowStockItems?.length ?? 0) > 0 && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[85vh] overflow-hidden shadow-2xl border border-gray-100 flex flex-col">
            <div className="flex justify-between items-center p-5 border-b border-gray-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-rose-500" />
                  Low Stock Items
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  {(data?.lowStockItems?.length ?? 0)} item{(data?.lowStockItems?.length ?? 0) !== 1 ? "s" : ""} at or below minimum threshold
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLowStockModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="overflow-y-auto flex-1">
              {/* Desktop table */}
              <table className="hidden md:table w-full text-sm">
                <thead className="bg-gray-50 sticky top-0">
                  <tr className="text-left text-xs uppercase font-semibold text-slate-500">
                    <th className="px-5 py-3">Item</th>
                    <th className="px-5 py-3 text-center">In Stock</th>
                    <th className="px-5 py-3 text-center">Min Level</th>
                    <th className="px-5 py-3 text-right">Short By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {(data?.lowStockItems ?? []).map((item) => {
                    const shortBy = Math.max(item.minThreshold - item.quantity, 0);
                    const isOut = item.quantity === 0;
                    return (
                      <tr key={item.id} className="hover:bg-rose-50/30 transition-colors">
                        <td className="px-5 py-3 font-semibold text-slate-900">{item.name}</td>
                        <td className="px-5 py-3 text-center">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${
                              isOut
                                ? "bg-rose-100 text-rose-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {item.quantity} {item.unit}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-center text-slate-600 font-mono">
                          {item.minThreshold} {item.unit}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-semibold text-rose-600">
                          {shortBy > 0 ? `${shortBy} ${item.unit}` : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Mobile panels */}
              <div className="md:hidden divide-y divide-gray-50">
                {(data?.lowStockItems ?? []).map((item) => {
                  const shortBy = Math.max(item.minThreshold - item.quantity, 0);
                  const isOut = item.quantity === 0;
                  return (
                    <div key={item.id} className="px-4 py-3 hover:bg-rose-50/30 transition-colors">
                      <p className="font-semibold text-slate-900 truncate">{item.name}</p>
                      <div className="flex items-center justify-between gap-2 mt-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isOut ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {item.quantity} {item.unit} in stock
                        </span>
                        <p className="text-xs font-mono text-rose-600 shrink-0">
                          {shortBy > 0 ? `Short ${shortBy} ${item.unit}` : `Min ${item.minThreshold}`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-5 border-t border-gray-100 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowLowStockModal(false)}
                className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Close
              </button>
              <Link
                href="/inventory"
                onClick={() => setShowLowStockModal(false)}
                className="px-4 py-2.5 text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors"
              >
                Go to Inventory
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Recent Deliveries Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h3 className="text-sm font-bold text-slate-900">Recent Deliveries</h3>
          <p className="text-xs text-slate-400 mt-0.5">Last 5 stock-in receipts</p>
        </div>
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-5 space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-8 bg-gray-100 rounded animate-pulse" />
              ))}
            </div>
          ) : recentStockIns.length === 0 ? (
            <div className="py-12 text-center">
              <Package className="h-8 w-8 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-400">No deliveries recorded yet</p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <table className="hidden md:table w-full text-xs">
                <thead>
                  <tr className="bg-gray-50 text-left">
                    <th className="px-5 py-3 font-semibold text-slate-600 uppercase tracking-wider">Invoice Ref</th>
                    <th className="px-5 py-3 font-semibold text-slate-600 uppercase tracking-wider">Supplier</th>
                    <th className="px-5 py-3 font-semibold text-slate-600 uppercase tracking-wider">Date</th>
                    <th className="px-5 py-3 font-semibold text-slate-600 uppercase tracking-wider">Items</th>
                    <th className="px-5 py-3 font-semibold text-slate-600 uppercase tracking-wider text-right">Total (GH₵)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {data!.recentStockIns.map((s) => (
                    <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3 font-mono font-medium text-slate-700">{s.referenceNumber}</td>
                      <td className="px-5 py-3 text-slate-600">{s.supplier?.name || "Unknown"}</td>
                      <td className="px-5 py-3 text-slate-500">{fmtDate(s.receivedDate)}</td>
                      <td className="px-5 py-3 text-slate-600">{(s.itemCount ?? s._count?.items ?? 0)} type{(s.itemCount ?? s._count?.items ?? 0) !== 1 ? "s" : ""}</td>
                      <td className="px-5 py-3 font-mono font-semibold text-slate-900 text-right">{fmt(s.totalCost || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Mobile panels */}
              <div className="md:hidden divide-y divide-gray-50">
                {data!.recentStockIns.map((s) => (
                  <div key={s.id} className="px-4 py-3 hover:bg-gray-50 transition-colors">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <p className="font-mono font-medium text-slate-700 truncate text-sm">{s.referenceNumber}</p>
                      <p className="font-mono font-semibold text-slate-900 text-sm shrink-0">{fmt(s.totalCost || 0)}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1.5">
                      <p className="text-xs text-slate-600 truncate">{s.supplier?.name || "Unknown"}</p>
                      <p className="text-xs text-slate-500 shrink-0">
                        {fmtDate(s.receivedDate)} · {(s.itemCount ?? s._count?.items ?? 0)} item{(s.itemCount ?? s._count?.items ?? 0) !== 1 ? "s" : ""}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
