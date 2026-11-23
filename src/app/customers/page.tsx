'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import ActionButton from '@/components/ActionButton';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchJson } from '@/lib/api/client';
import { queryKeys, staleTimes } from '@/lib/api/query-keys';
import { Users, Plus, X, ChevronRight } from 'lucide-react';

interface Customer {
  id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  balanceOwed: number;
  amountOwed: number;
}

const formatGHC = (amount: number) =>
  `GH₵ ${amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function CustomersPage() {
  const { status } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', phone: '', notes: '' });

  const { data: customers = [], isLoading: loading } = useQuery({
    queryKey: queryKeys.customers,
    queryFn: () => fetchJson<Customer[]>('/api/customers'),
    staleTime: staleTimes.default,
  });

  const totalOwed = customers.reduce((s, c) => s + c.amountOwed, 0);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.customers });
    queryClient.invalidateQueries({ queryKey: queryKeys.financial(new Date().getMonth() + 1, new Date().getFullYear()) });
  };

  const { run: handleAdd, loading: adding } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    });
    if (res.ok) {
      setIsAddOpen(false);
      setFormData({ name: '', phone: '', notes: '' });
      refresh();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || 'Failed to add customer');
    }
  });

  if (status === 'loading') {
    return (
      <AppShell>
        <div className="p-6 space-y-4 animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6" />
          <div className="h-[400px] bg-gray-200 rounded-2xl w-full" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-gray-600 shrink-0" />
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Customers</h1>
              <p className="text-sm text-slate-500 mt-0.5">Track credit and half-payment balances</p>
            </div>
          </div>
          <button
            onClick={() => setIsAddOpen(true)}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-xl font-semibold transition-colors flex items-center gap-2 shadow-sm shrink-0"
          >
            <Plus className="w-4 h-4" /> Add Customer
          </button>
        </div>

        {!loading && customers.length > 0 && (
          <div className="bg-rose-50 border border-rose-100 rounded-2xl px-5 py-4">
            <p className="text-xs font-bold uppercase tracking-wider text-rose-700">Customers owing us</p>
            <p className="text-2xl font-bold text-rose-800 font-mono mt-1">{formatGHC(totalOwed)}</p>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[1, 2, 3].map(i => <div key={i} className="h-12 bg-gray-100 rounded-xl" />)}
            </div>
          ) : customers.length === 0 ? (
            <div className="p-12 text-center text-gray-500">
              <Users className="w-12 h-12 text-gray-200 mx-auto mb-3" />
              <p>No customers registered yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {customers.map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => router.push(`/customers/${c.id}`)}
                  className="w-full flex items-center justify-between px-5 py-4 hover:bg-slate-50 text-left"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{c.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{c.phone || 'No phone'}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {c.amountOwed > 0 ? (
                      <span className="font-mono font-bold text-rose-700">{formatGHC(c.amountOwed)}</span>
                    ) : (
                      <span className="text-xs text-slate-400">Settled</span>
                    )}
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {isAddOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/40">
          <form onSubmit={handleAdd} className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Add Customer</h2>
              <button type="button" onClick={() => setIsAddOpen(false)}><X size={18} /></button>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">Name</label>
              <input
                required
                value={formData.name}
                onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">Phone (optional)</label>
              <input
                value={formData.phone}
                onChange={e => setFormData(p => ({ ...p, phone: e.target.value }))}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">Notes (optional)</label>
              <textarea
                value={formData.notes}
                onChange={e => setFormData(p => ({ ...p, notes: e.target.value }))}
                rows={2}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold resize-none"
              />
            </div>
            <ActionButton
              type="submit"
              loading={adding}
              className="w-full py-2.5 bg-slate-900 text-white rounded-xl font-bold"
            >
              Save Customer
            </ActionButton>
          </form>
        </div>
      )}
    </AppShell>
  );
}
