'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import NumberInput from '@/components/NumberInput';
import ActionButton from '@/components/ActionButton';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchJson } from '@/lib/api/client';
import { queryKeys, staleTimes } from '@/lib/api/query-keys';
import { Users, Plus, X, ChevronRight, Wallet } from 'lucide-react';

interface Supplier {
  id: string;
  name: string;
  amountOwed: number;
  depositBalance?: number;
}

const formatGHC = (amount: number) =>
  `GH₵ ${amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function SuppliersPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [payTarget, setPayTarget] = useState<Supplier | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payNotes, setPayNotes] = useState('');
  const [formData, setFormData] = useState({
    name: '', contactPerson: '', phone: '', email: '', address: '', balanceOwed: 0,
  });

  const isOwner = session?.user?.role === 'OWNER';

  const { data: suppliers = [], isLoading: loading } = useQuery({
    queryKey: queryKeys.suppliers('full'),
    queryFn: () => fetchJson<Supplier[]>('/api/suppliers?mode=full'),
    staleTime: staleTimes.default,
  });

  const totalOwed = suppliers.reduce((s, sup) => s + sup.amountOwed, 0);
  const totalDeposits = suppliers.reduce((s, sup) => s + (sup.depositBalance ?? 0), 0);

  const refreshSuppliers = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.suppliers('full') });
    queryClient.invalidateQueries({ queryKey: queryKeys.suppliers('summary') });
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    queryClient.invalidateQueries({ queryKey: ['financial'] });
  };

  const openPayModal = (sup: Supplier, e: React.MouseEvent) => {
    e.stopPropagation();
    if (sup.amountOwed <= 0) return;
    setPayTarget(sup);
    setPayAmount(sup.amountOwed);
    setPayNotes('');
  };

  const { run: handlePayDebt, loading: paySubmitting } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget || payAmount <= 0) return;
    try {
      const res = await fetch(`/api/suppliers/${payTarget.id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: payAmount, notes: payNotes }),
      });
      if (res.ok) {
        setPayTarget(null);
        refreshSuppliers();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Failed to record payment');
      }
    } catch {
      alert('Error recording payment');
    }
  });

  const { run: handleAddSubmit, loading: addingSupplier } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/suppliers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        setIsAddModalOpen(false);
        setFormData({ name: '', contactPerson: '', phone: '', email: '', address: '', balanceOwed: 0 });
        refreshSuppliers();
      } else {
        alert('Failed to add supplier');
      }
    } catch (error) {
      console.error(error);
    }
  });

  if (status === 'loading') {
    return (
      <AppShell>
        <div className="p-6 space-y-4 animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="h-[400px] bg-gray-200 rounded-2xl w-full"></div>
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
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Suppliers</h1>
              <p className="text-sm text-slate-500 mt-0.5">Tap a supplier to view details and activity</p>
            </div>
          </div>
          {isOwner && (
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-xl font-semibold transition-colors flex items-center gap-2 shadow-sm shrink-0"
            >
              <Plus className="w-4 h-4" /> Add Supplier
            </button>
          )}
        </div>

        {!loading && suppliers.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-amber-50 border border-amber-100 rounded-2xl px-5 py-4">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700">We owe them</p>
              <p className="text-2xl font-bold text-amber-800 font-mono mt-1">{formatGHC(totalOwed)}</p>
            </div>
            <div className="bg-emerald-50 border border-emerald-100 rounded-2xl px-5 py-4">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Deposits they hold</p>
              <p className="text-2xl font-bold text-emerald-800 font-mono mt-1">{formatGHC(totalDeposits)}</p>
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-12 bg-gray-100 rounded-xl"></div>
              ))}
            </div>
          ) : suppliers.length === 0 ? (
            <div className="p-12 text-center text-gray-500">
              <Users className="w-12 h-12 text-gray-200 mx-auto mb-3" />
              <p>No suppliers registered yet.</p>
            </div>
          ) : (
            <>
              <div className="hidden sm:grid grid-cols-[1fr_auto_auto_auto] gap-4 px-5 py-3 bg-slate-50 border-b border-gray-100 text-xs font-bold uppercase tracking-wider text-slate-500">
                <span>Supplier</span>
                <span className="text-right w-28">We owe</span>
                <span className="text-right w-28">They hold</span>
                {isOwner && <span className="text-right w-24">Actions</span>}
              </div>
              <div className="divide-y divide-gray-100">
                {suppliers.map(sup => (
                  <div
                    key={sup.id}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto_auto] gap-2 sm:gap-4 items-center px-5 py-4 hover:bg-slate-50 transition-colors group"
                  >
                    <button
                      onClick={() => router.push(`/suppliers/${sup.id}`)}
                      className="flex items-center justify-between sm:justify-start text-left min-w-0 gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">{sup.name}</p>
                        {sup.amountOwed > 0 && (sup.depositBalance ?? 0) > 0 ? (
                          <p className="text-xs text-slate-500 font-medium mt-0.5">Both sides have a balance</p>
                        ) : sup.amountOwed > 0 ? (
                          <p className="text-xs text-amber-600 font-medium mt-0.5">Outstanding balance</p>
                        ) : (sup.depositBalance ?? 0) > 0 ? (
                          <p className="text-xs text-emerald-600 font-medium mt-0.5">Deposit for future goods</p>
                        ) : null}
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 sm:hidden shrink-0" />
                    </button>
                    <div className="flex items-center justify-between sm:justify-end sm:w-28">
                      <span className="text-xs font-bold uppercase text-slate-400 sm:hidden">We owe</span>
                      <span className={`font-bold font-mono text-sm ${sup.amountOwed > 0 ? 'text-amber-700' : 'text-slate-400'}`}>
                        {formatGHC(sup.amountOwed)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end sm:w-28">
                      <span className="text-xs font-bold uppercase text-slate-400 sm:hidden">They hold</span>
                      <span className={`font-bold font-mono text-sm ${(sup.depositBalance ?? 0) > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {formatGHC(sup.depositBalance ?? 0)}
                      </span>
                    </div>
                    {isOwner && (
                      <div className="flex sm:justify-end sm:w-24">
                        <button
                          onClick={e => openPayModal(sup, e)}
                          disabled={sup.amountOwed <= 0}
                          title={sup.amountOwed <= 0 ? 'No outstanding balance' : 'Record payment'}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-emerald-50"
                        >
                          <Wallet size={14} /> Pay Debt
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {isAddModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl border border-gray-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-800">Add New Supplier</h2>
              <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="p-5 space-y-4">
              <div>
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Company Name *</label>
                <input required type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Contact Person</label>
                <input type="text" value={formData.contactPerson} onChange={e => setFormData({ ...formData, contactPerson: e.target.value })} className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Phone</label>
                <input type="text" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Email</label>
                <input type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Address</label>
                <textarea rows={3} value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Amount Owed (GH₵)</label>
                <NumberInput
                  min={0}
                  step={0.01}
                  value={formData.balanceOwed}
                  onChange={v => setFormData({ ...formData, balanceOwed: v })}
                  placeholder="0.00"
                  className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm font-mono focus:ring-2 focus:ring-blue-500 outline-none"
                />
                <p className="text-xs text-slate-400 mt-1">Opening balance owed to this supplier (optional)</p>
              </div>
              <div className="pt-2 flex justify-end gap-3">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-xl">Cancel</button>
                <ActionButton type="submit" loading={addingSupplier} loadingText="Saving..." className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm disabled:opacity-60">
                  Save Supplier
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {payTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl border border-gray-100">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-800">Pay Debt</h2>
              <button onClick={() => setPayTarget(null)} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePayDebt} className="p-5 space-y-4">
              <p className="text-sm text-slate-600">
                Record payment to <span className="font-semibold text-slate-900">{payTarget.name}</span>
              </p>
              <p className="text-xs text-amber-700 font-medium">Outstanding: {formatGHC(payTarget.amountOwed)}</p>
              <div>
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Payment Amount (GH₵)</label>
                <NumberInput
                  min={0.01}
                  max={payTarget.amountOwed}
                  step={0.01}
                  required
                  value={payAmount}
                  onChange={setPayAmount}
                  className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm font-mono font-bold focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Notes (Optional)</label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={e => setPayNotes(e.target.value)}
                  placeholder="e.g. Bank transfer ref"
                  className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setPayTarget(null)} className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-xl">Cancel</button>
                <ActionButton type="submit" loading={paySubmitting} loadingText="Processing..." className="px-4 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-xl shadow-sm">
                  Confirm Payment
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
