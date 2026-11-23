'use client';

import { useState, useEffect, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import AppShell from '@/components/AppShell';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { fetchJson, normalizePaginated, PaginatedResponse } from '@/lib/api/client';
import { queryKeys, staleTimes } from '@/lib/api/query-keys';
import { Activity, Search, X } from 'lucide-react';

interface ActivityLog {
  id: string;
  action: string;
  details: string;
  createdAt: string;
  user: {
    fullName: string;
  } | null;
}

interface UserOption {
  id: string;
  fullName: string;
}

const ACTION_OPTIONS = [
  { value: 'ALL', label: 'All Actions' },
  { value: 'STOCK_IN', label: 'Stock In' },
  { value: 'STOCK_OUT', label: 'Stock Out' },
  { value: 'ORDER_CREATED', label: 'Order Created' },
  { value: 'ORDER_RECEIVED', label: 'Order Received' },
  { value: 'ORDER_CANCELLED', label: 'Order Cancelled' },
  { value: 'ITEM_CREATED', label: 'Item Created' },
  { value: 'ITEM_EDITED', label: 'Item Edited' },
  { value: 'ITEM_DELETED', label: 'Item Deleted' },
  { value: 'PRICE_CHANGED', label: 'Price Changed' },
  { value: 'SUPPLIER_CREATED', label: 'Supplier Created' },
  { value: 'SUPPLIER_EDITED', label: 'Supplier Edited' },
  { value: 'SUPPLIER_DELETED', label: 'Supplier Deleted' },
  { value: 'SUPPLIER_PAYMENT', label: 'Supplier Payment' },
  { value: 'SUPPLIER_DEPOSIT', label: 'Supplier Deposit' },
  { value: 'CUSTOMER_CREATED', label: 'Customer Created' },
  { value: 'CUSTOMER_EDITED', label: 'Customer Edited' },
  { value: 'CUSTOMER_DELETED', label: 'Customer Deleted' },
  { value: 'CUSTOMER_PAYMENT', label: 'Customer Payment' },
  { value: 'USER_LOGIN', label: 'User Login' },
  { value: 'USER_CREATED', label: 'User Created' },
  { value: 'USER_DELETED', label: 'User Deleted' },
  { value: 'STOCK_IN_DELETED', label: 'Stock In Deleted' },
  { value: 'STOCK_OUT_DELETED', label: 'Stock Out Deleted' },
];

function buildLogFilters(
  search: string,
  actionFilter: string,
  userFilter: string,
  dateFrom: string,
  dateTo: string
): Record<string, string> {
  const filters: Record<string, string> = {};
  if (search) filters.search = search;
  if (actionFilter !== 'ALL') filters.action = actionFilter;
  if (userFilter !== 'ALL') filters.userId = userFilter;
  if (dateFrom) filters.from = dateFrom;
  if (dateTo) filters.to = dateTo;
  return filters;
}

function buildLogsUrl(filters: Record<string, string>, cursor?: string | null) {
  const params = new URLSearchParams({ limit: '50' });
  Object.entries(filters).forEach(([key, value]) => params.set(key, value));
  if (cursor) params.set('cursor', cursor);
  return `/api/activity-logs?${params}`;
}

export default function ActivityLogsPage() {
  const { data: session, status } = useSession();
  const isOwner = session?.user?.role === 'OWNER';

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [userFilter, setUserFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [search]);

  const logFilters = useMemo(
    () => buildLogFilters(debouncedSearch, actionFilter, userFilter, dateFrom, dateTo),
    [debouncedSearch, actionFilter, userFilter, dateFrom, dateTo]
  );

  const hasFilters = search || actionFilter !== 'ALL' || userFilter !== 'ALL' || dateFrom || dateTo;

  const { data: users = [] } = useQuery({
    queryKey: queryKeys.users,
    queryFn: () => fetchJson<UserOption[]>('/api/users'),
    enabled: isOwner,
    staleTime: staleTimes.default,
  });

  const {
    data: logPages,
    isLoading: loading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: queryKeys.activityLogs(logFilters),
    queryFn: async ({ pageParam }) => {
      const payload = await fetchJson<PaginatedResponse<ActivityLog> | ActivityLog[]>(
        buildLogsUrl(logFilters, pageParam)
      );
      return normalizePaginated(payload);
    },
    initialPageParam: null as string | null,
    getNextPageParam: lastPage => (lastPage.hasMore ? lastPage.nextCursor ?? undefined : undefined),
    enabled: isOwner,
    staleTime: staleTimes.default,
  });

  const logs = logPages?.pages.flatMap(page => page.data) ?? [];

  const clearFilters = () => {
    setSearch('');
    setActionFilter('ALL');
    setUserFilter('ALL');
    setDateFrom('');
    setDateTo('');
  };

  const getActionBadgeColor = (action: string) => {
    switch (action) {
      case 'STOCK_IN': return 'bg-green-100 text-green-700 border-green-200';
      case 'STOCK_OUT': return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'ORDER_CREATED': return 'bg-sky-100 text-sky-700 border-sky-200';
      case 'ORDER_RECEIVED': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'ORDER_CANCELLED': return 'bg-slate-100 text-slate-600 border-slate-200';
      case 'ITEM_CREATED': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'ITEM_EDITED': return 'bg-slate-100 text-slate-700 border-slate-200';
      case 'ITEM_DELETED': return 'bg-red-100 text-red-700 border-red-200';
      case 'PRICE_CHANGED': return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'SUPPLIER_CREATED':
      case 'SUPPLIER_EDITED': return 'bg-teal-100 text-teal-700 border-teal-200';
      case 'SUPPLIER_PAYMENT': return 'bg-violet-100 text-violet-700 border-violet-200';
      case 'SUPPLIER_DEPOSIT': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'CUSTOMER_CREATED':
      case 'CUSTOMER_EDITED': return 'bg-sky-100 text-sky-700 border-sky-200';
      case 'CUSTOMER_PAYMENT': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'CUSTOMER_DELETED': return 'bg-red-100 text-red-700 border-red-200';
      case 'SUPPLIER_DELETED': return 'bg-red-100 text-red-700 border-red-200';
      case 'USER_LOGIN': return 'bg-gray-100 text-gray-700 border-gray-200';
      case 'USER_CREATED': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'USER_DELETED': return 'bg-red-100 text-red-700 border-red-200';
      case 'STOCK_IN_DELETED':
      case 'STOCK_OUT_DELETED': return 'bg-rose-100 text-rose-700 border-rose-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  if (status === 'loading') {
    return (
      <AppShell>
        <div className="p-6 space-y-4 animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="h-[500px] bg-gray-200 rounded-2xl w-full"></div>
        </div>
      </AppShell>
    );
  }

  if (!isOwner) {
    return (
      <AppShell>
        <div className="p-6 flex items-center justify-center h-[80vh]">
          <div className="text-center space-y-4">
            <h1 className="text-2xl font-semibold text-gray-800">Access Restricted</h1>
            <p className="text-gray-500 text-sm">You do not have permission to view this page.</p>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex items-center gap-2">
          <Activity className="w-6 h-6 text-gray-700" />
          <div>
            <h1 className="text-2xl font-semibold text-gray-800">Activity Logs</h1>
            <p className="text-sm text-slate-500 mt-0.5">Track all actions across the system</p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-3 sm:p-4 rounded-2xl shadow-sm border border-gray-100 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text"
                placeholder="Search description..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm font-semibold text-slate-900"
              />
            </div>
            <select
              value={actionFilter}
              onChange={e => setActionFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm font-semibold text-slate-900 bg-white sm:min-w-[180px]"
            >
              {ACTION_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <select
              value={userFilter}
              onChange={e => setUserFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm font-semibold text-slate-900 bg-white sm:min-w-[160px]"
            >
              <option value="ALL">All Staff</option>
              {users.map(u => (
                <option key={u.id} value={u.id}>{u.fullName}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <div className="flex flex-col sm:flex-row gap-3 flex-1">
              <div className="flex-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">From</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={e => setDateFrom(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm font-semibold text-slate-900 bg-white"
                />
              </div>
              <div className="flex-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">To</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={e => setDateTo(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm font-semibold text-slate-900 bg-white"
                />
              </div>
            </div>
            {hasFilters && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors shrink-0"
              >
                <X size={14} /> Clear filters
              </button>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
          {loading ? (
            <div className="p-6 space-y-4 animate-pulse">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex gap-4">
                  <div className="h-6 w-32 bg-gray-100 rounded"></div>
                  <div className="h-6 w-32 bg-gray-100 rounded"></div>
                  <div className="h-6 w-24 bg-gray-100 rounded-full"></div>
                  <div className="h-6 flex-1 bg-gray-100 rounded"></div>
                </div>
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="p-12 text-center text-gray-500">
              <Activity className="w-12 h-12 text-gray-200 mx-auto mb-3" />
              <p>{hasFilters ? 'No logs match your filters.' : 'No activity logs found.'}</p>
            </div>
          ) : (
            <div className="overflow-y-auto max-h-[60vh] sm:max-h-[560px] divide-y divide-gray-100">
              {/* Desktop table */}
              <div className="hidden md:block">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-gray-50/95 backdrop-blur-sm text-gray-600 border-b border-gray-100 sticky top-0 z-10 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                    <tr>
                      <th className="px-6 py-3.5 font-semibold text-xs uppercase tracking-wider text-slate-500">Date & Time</th>
                      <th className="px-6 py-3.5 font-semibold text-xs uppercase tracking-wider text-slate-500">Staff Member</th>
                      <th className="px-6 py-3.5 font-semibold text-xs uppercase tracking-wider text-slate-500">Action</th>
                      <th className="px-6 py-3.5 font-semibold text-xs uppercase tracking-wider text-slate-500 w-full">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-6 py-3.5 text-gray-500 text-xs">
                          {new Date(log.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="px-6 py-3.5 font-semibold text-gray-900 text-sm">
                          {log.user?.fullName || 'System'}
                        </td>
                        <td className="px-6 py-3.5">
                          <span className={`px-2.5 py-1 text-[11px] font-semibold border rounded-full ${getActionBadgeColor(log.action)}`}>
                            {log.action.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-gray-600 text-sm whitespace-normal min-w-[300px]">
                          {log.details}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile panels */}
              <div className="md:hidden divide-y divide-gray-100">
                {logs.map((log) => (
                  <div key={log.id} className="px-4 py-3.5 hover:bg-gray-50/50 transition-colors">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <p className="font-semibold text-gray-900 truncate text-sm">{log.user?.fullName || 'System'}</p>
                      <span className={`px-2 py-0.5 text-[10px] font-semibold border rounded-full shrink-0 ${getActionBadgeColor(log.action)}`}>
                        {log.action.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="mt-1.5 space-y-1">
                      <p className="text-[11px] text-gray-400">
                        {new Date(log.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                      <p className="text-xs text-gray-600 leading-relaxed">{log.details}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer bar */}
          {!loading && logs.length > 0 && (
            <div className="px-5 py-3 border-t border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row items-center justify-between gap-2">
              <p className="text-xs text-slate-500 font-medium">Showing {logs.length} log{logs.length !== 1 ? 's' : ''}</p>
              {hasNextPage && (
                <button
                  type="button"
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                  className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-slate-700 hover:bg-gray-100 shadow-sm disabled:opacity-50 transition-colors"
                >
                  {isFetchingNextPage ? 'Loading…' : 'Load more logs'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
