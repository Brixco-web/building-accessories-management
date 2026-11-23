'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import AppShell from '@/components/AppShell';
import NumberInput from '@/components/NumberInput';
import ActionButton from '@/components/ActionButton';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchJson } from '@/lib/api/client';
import { queryKeys, staleTimes } from '@/lib/api/query-keys';
import { ArrowLeft, Phone, Edit2, Trash2, X, Wallet } from 'lucide-react';

type Credit = {
  id: string;
  saleReference: string;
  saleTotal: number;
  amountPaid: number;
  amountOwed: number;
  paymentType: 'FULL' | 'PARTIAL' | 'CREDIT';
  createdAt: string;
};

type CustomerDetail = {
  id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  balanceOwed: number;
  amountOwed: number;
  credits: Credit[];
};

const formatGHC = (amount: number) =>
  `GH₵ ${amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const paymentLabel = (type: Credit['paymentType']) =>
  type === 'PARTIAL' ? 'Half payment' : type === 'CREDIT' ? 'On credit' : 'Full payment';

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const isOwner = session?.user?.role === 'OWNER';

  const { data: customer, isLoading, error } = useQuery({
    queryKey: queryKeys.customer(id),
    queryFn: () => fetchJson<CustomerDetail>(`/api/customers/${id}`),
    enabled: !!id,
    staleTime: staleTimes.default,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.customer(id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.customers });
  };

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState(0);
  const [payNotes, setPayNotes] = useState('');
  const [editForm, setEditForm] = useState({ name: '', phone: '', notes: '' });

  const openEdit = () => {
    if (!customer) return;
    setEditForm({ name: customer.name, phone: customer.phone || '', notes: customer.notes || '' });
    setIsEditOpen(true);
  };

  const { run: saveEdit, loading: saving } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/customers/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editForm),
    });
    if (res.ok) {
      setIsEditOpen(false);
      refresh();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || 'Failed to update');
    }
  });

  const { run: collectPay, loading: paying } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/customers/${id}/pay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: payAmount, notes: payNotes }),
    });
    if (res.ok) {
      setIsPayOpen(false);
      refresh();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || 'Failed to record payment');
    }
  });

  const { run: deleteCustomer, loading: deleting } = useAsyncAction(async () => {
    if (!confirm('Delete this customer?')) return;
    const res = await fetch(`/api/customers/${id}`, { method: 'DELETE' });
    if (res.ok) router.push('/customers');
    else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || 'Failed to delete');
    }
  });

  if (isLoading) {
    return (
      <AppShell>
        <div className="p-6 animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/3" />
          <div className="h-40 bg-gray-200 rounded-2xl" />
        </div>
      </AppShell>
    );
  }

  if (!customer) {
    return (
      <AppShell>
        <div className="p-12 text-center text-slate-400">{error?.message || 'Customer not found.'}</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => router.push('/customers')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft size={16} /> Back to Customers
        </button>

        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{customer.name}</h1>
            {customer.phone && (
              <p className="text-sm text-slate-500 mt-1 flex items-center gap-1.5">
                <Phone size={14} /> {customer.phone}
              </p>
            )}
            {customer.notes && <p className="text-sm text-slate-500 mt-1">{customer.notes}</p>}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={openEdit} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50">
              <Edit2 size={16} />
            </button>
            {isOwner && (
              <ActionButton
                onClick={deleteCustomer}
                loading={deleting}
                className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 size={16} />
              </ActionButton>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-rose-100 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-rose-700">Amount owed</p>
            <p className="text-2xl font-bold font-mono text-rose-800 mt-1">{formatGHC(customer.amountOwed)}</p>
          </div>
          {customer.amountOwed > 0 && (
            <ActionButton
              onClick={() => {
                setPayAmount(customer.amountOwed);
                setPayNotes('');
                setIsPayOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white rounded-xl font-bold"
            >
              <Wallet size={16} /> Collect Payment
            </ActionButton>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">Credit sales</h2>
          </div>
          {customer.credits.length === 0 ? (
            <div className="px-5 py-10 text-center text-slate-400 text-sm">No credit or half-payment sales yet.</div>
          ) : (
            <div className="divide-y divide-gray-100">
              {customer.credits.map(credit => (
                <div key={credit.id} className="px-5 py-3.5 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{credit.saleReference}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {paymentLabel(credit.paymentType)} · paid {formatGHC(credit.amountPaid)}
                    </p>
                  </div>
                  <span className={`font-mono font-bold ${credit.amountOwed > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                    {formatGHC(credit.amountOwed)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {isEditOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/40">
          <form onSubmit={saveEdit} className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Edit Customer</h2>
              <button type="button" onClick={() => setIsEditOpen(false)}><X size={18} /></button>
            </div>
            <input
              required
              value={editForm.name}
              onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold"
            />
            <input
              value={editForm.phone}
              onChange={e => setEditForm(p => ({ ...p, phone: e.target.value }))}
              placeholder="Phone"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold"
            />
            <textarea
              value={editForm.notes}
              onChange={e => setEditForm(p => ({ ...p, notes: e.target.value }))}
              placeholder="Notes"
              rows={2}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold resize-none"
            />
            <ActionButton type="submit" loading={saving} className="w-full py-2.5 bg-slate-900 text-white rounded-xl font-bold">
              Save Changes
            </ActionButton>
          </form>
        </div>
      )}

      {isPayOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/40">
          <form onSubmit={collectPay} className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Collect from {customer.name}</h2>
              <button type="button" onClick={() => setIsPayOpen(false)}><X size={18} /></button>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-1.5">Amount</label>
              <NumberInput
                min={0.01}
                max={customer.amountOwed}
                step={0.01}
                value={payAmount}
                onChange={setPayAmount}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-mono font-bold"
              />
            </div>
            <input
              value={payNotes}
              onChange={e => setPayNotes(e.target.value)}
              placeholder="Notes (optional)"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold"
            />
            <ActionButton type="submit" loading={paying} className="w-full py-2.5 bg-slate-900 text-white rounded-xl font-bold">
              Record Payment
            </ActionButton>
          </form>
        </div>
      )}
    </AppShell>
  );
}
