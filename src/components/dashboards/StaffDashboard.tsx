"use client";

import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import { PackagePlus, ShoppingCart, Package, AlertTriangle } from "lucide-react";
import Link from "next/link";
import { fetchJson } from "@/lib/api/client";
import { queryKeys, staleTimes } from "@/lib/api/query-keys";
interface DashboardData {
  totalItems: number;
  lowStockItems: { id: string; name: string; quantity: number; minThreshold: number }[];
  recentStockOuts: { id: string; item?: { name: string }; quantity: number; totalAmount: number; dispatchedAt: string }[];
}

const fmt = (n: number) =>
  `GH₵ ${n.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function StaffDashboard() {
  const { data: session } = useSession();
  const fullName = session?.user?.fullName ?? "there";

  const { data, isLoading: loading } = useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => fetchJson<DashboardData>("/api/dashboard"),
    staleTime: staleTimes.dashboard,
  });
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
  const firstName = fullName.split(" ")[0];

  const recentStockOuts = data?.recentStockOuts ?? [];

  return (
    <div>
      {/* Greeting */}
      <div className="mb-6">
        <h2 className="text-xl font-serif font-bold text-slate-900">{greeting}, {firstName}! 👋</h2>
        <p className="text-sm text-slate-500 mt-0.5">Here&lsquo;s what&apos;s happening in the shop today.</p>
      </div>

      {/* Quick Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <Link
          href="/sales"
          className="group bg-slate-900 hover:bg-slate-800 text-white rounded-2xl p-6 flex items-center gap-4 transition-all shadow-sm hover:shadow-md"
        >
          <div className="bg-white/10 group-hover:bg-white/20 p-3 rounded-xl transition-colors">
            <ShoppingCart className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="font-bold text-base">Record a Sale</p>
            <p className="text-slate-300 text-sm mt-0.5">Dispatch items to a customer</p>
          </div>
        </Link>

        <Link
          href="/orders"
          className="group bg-white hover:bg-slate-50 border border-gray-200 text-slate-900 rounded-2xl p-6 flex items-center gap-4 transition-all shadow-sm hover:shadow-md"
        >
          <div className="bg-slate-100 group-hover:bg-slate-200 p-3 rounded-xl transition-colors">
            <PackagePlus className="h-6 w-6 text-slate-700" />
          </div>
          <div>
            <p className="font-bold text-base text-slate-900">Place Order</p>
            <p className="text-slate-500 text-sm mt-0.5">Track stock ordered from suppliers</p>
          </div>
        </Link>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-start justify-between mb-3">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Items Available</p>
            <div className="bg-slate-100 p-2 rounded-xl">
              <Package className="h-4 w-4 text-slate-600" />
            </div>
          </div>
          {loading ? (
            <div className="h-7 bg-gray-100 rounded animate-pulse" />
          ) : (
            <p className="text-2xl font-bold text-slate-900">{data?.totalItems ?? 0} <span className="text-sm font-normal text-slate-400">items</span></p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-start justify-between mb-3">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Running Low</p>
            <div className="bg-rose-50 p-2 rounded-xl">
              <AlertTriangle className="h-4 w-4 text-rose-500" />
            </div>
          </div>
          {loading ? (
            <div className="h-7 bg-gray-100 rounded animate-pulse" />
          ) : (
            <>
              <p className="text-2xl font-bold text-slate-900">
                {data?.lowStockItems?.length ?? 0} <span className="text-sm font-normal text-slate-400">items</span>
              </p>
              {(data?.lowStockItems?.length ?? 0) > 0 && (
                <p className="text-xs text-rose-500 mt-1">
                  {data!.lowStockItems.slice(0, 2).map((i) => i.name).join(", ")}
                  {data!.lowStockItems.length > 2 ? ` +${data!.lowStockItems.length - 2} more` : ""}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {/* Recent Sales */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h3 className="text-sm font-bold text-slate-900">Recent Sales</h3>
          <p className="text-xs text-slate-400 mt-0.5">Your last recorded transactions</p>
        </div>
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-5 space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-8 bg-gray-100 rounded animate-pulse" />
              ))}
            </div>
          ) : recentStockOuts.length === 0 ? (
            <div className="py-12 text-center">
              <ShoppingCart className="h-8 w-8 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-400">No sales recorded yet</p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <table className="hidden md:table w-full text-xs">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-5 py-3 text-left font-semibold text-slate-600 uppercase tracking-wider">Item</th>
                    <th className="px-5 py-3 text-left font-semibold text-slate-600 uppercase tracking-wider">Qty</th>
                    <th className="px-5 py-3 text-right font-semibold text-slate-600 uppercase tracking-wider">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {recentStockOuts.map((s) => (
                    <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3 text-slate-700 font-medium">{s.item?.name || "Unknown Item"}</td>
                      <td className="px-5 py-3 text-slate-500">{s.quantity} pcs</td>
                      <td className="px-5 py-3 font-mono font-semibold text-slate-900 text-right">{fmt(s.totalAmount || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Mobile panels */}
              <div className="md:hidden divide-y divide-gray-50">
                {recentStockOuts.map((s) => (
                  <div key={s.id} className="px-4 py-3 hover:bg-gray-50 transition-colors">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <p className="font-medium text-slate-700 truncate">{s.item?.name || "Unknown Item"}</p>
                      <p className="font-mono font-semibold text-slate-900 text-sm shrink-0">{fmt(s.totalAmount || 0)}</p>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{s.quantity} pcs</p>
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
