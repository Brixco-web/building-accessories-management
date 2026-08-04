'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import AppShell from '@/components/AppShell';
import { Activity } from 'lucide-react';


interface ActivityLog {
  id: string;
  action: string;
  details: string;
  createdAt: string;
  user: {
    fullName: string;
  };
}

export default function ActivityLogsPage() {
  const { data: session, status } = useSession();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    try {
      const res = await fetch('/api/activity-logs?limit=100');
      if (res.ok) {
        const data = await res.json();
        setLogs(data);
      }
    } catch (error) {
      console.error('Error fetching activity logs:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    if (session?.user?.role === 'OWNER') {
      fetch('/api/activity-logs?limit=100')
        .then(res => res.ok ? res.json() : [])
        .then(data => {
          if (!ignore) {
            setLogs(data);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!ignore) setLoading(false);
        });
    }
    return () => { ignore = true; };
  }, [session]);

  const getActionBadgeColor = (action: string) => {
    switch (action) {
      case 'STOCK_IN': return 'bg-green-100 text-green-700 border-green-200';
      case 'STOCK_OUT': return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'ITEM_CREATED': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'ITEM_EDITED': return 'bg-slate-100 text-slate-700 border-slate-200';
      case 'ITEM_DELETED': return 'bg-red-100 text-red-700 border-red-200';
      case 'PRICE_CHANGED': return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'SUPPLIER_CREATED':
      case 'SUPPLIER_EDITED': return 'bg-teal-100 text-teal-700 border-teal-200';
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

  if (session?.user?.role !== 'OWNER') {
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
        <div className="flex items-center gap-2 mb-6">
          <Activity className="w-6 h-6 text-gray-700" />
          <h1 className="text-2xl font-semibold text-gray-800">Activity Logs</h1>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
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
              <p>No activity logs found.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-gray-50/50 text-gray-600 border-b border-gray-100">
                  <tr>
                    <th className="px-6 py-4 font-medium">Date & Time</th>
                    <th className="px-6 py-4 font-medium">Staff Member</th>
                    <th className="px-6 py-4 font-medium">Action</th>
                    <th className="px-6 py-4 font-medium w-full">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-6 py-4 text-gray-500">
                        {new Date(log.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="px-6 py-4 font-medium text-gray-900">
                        {log.user?.fullName || 'System'}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 text-[11px] font-medium border rounded-full ${getActionBadgeColor(log.action)}`}>
                          {log.action.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-600 whitespace-normal min-w-[300px]">
                        {log.details}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
