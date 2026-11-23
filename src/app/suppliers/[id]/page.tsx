'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import AppShell from '@/components/AppShell';
import NumberInput from '@/components/NumberInput';
import ActionButton from '@/components/ActionButton';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchJson } from '@/lib/api/client';
import { queryKeys, staleTimes } from '@/lib/api/query-keys';
import {
  ArrowLeft, Phone, Mail, MapPin, User, Edit2, Trash2, X,
  Package, ClipboardList, Boxes, Wallet, Banknote,
} from 'lucide-react';

type ActivityEntry = {
  id: string;
  type: 'ORDER' | 'STOCK_IN' | 'PAYMENT' | 'DEPOSIT';
  action: string;
  title: string;
  details: string;
  amount: number;
  date: string;
  status: string;
};

type SupplierDeposit = {
  id: string;
  amount: number;
  notes: string | null;
  createdAt: string;
};

type SupplierDetail = {
  id: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  balanceOwed: number;
  depositBalance: number;
  createdAt: string;
  amountOwed: number;
  totalPurchased: number;
  openOrders: number;
  counts: { orders: number; stockIns: number; items: number };
  linkedItems: { id: string; name: string; quantity: number; unit: string; costPrice: number }[];
  deposits: SupplierDeposit[];
  activity: ActivityEntry[];
};

const formatGHC = (amount: number) =>
  `GH₵ ${amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const actionColors: Record<string, string> = {
  ORDER_CREATED: 'bg-sky-100 text-sky-700',
  ORDER_RECEIVED: 'bg-emerald-100 text-emerald-700',
  ORDER_CANCELLED: 'bg-slate-100 text-slate-600',
  STOCK_IN: 'bg-green-100 text-green-700',
  SUPPLIER_PAYMENT: 'bg-violet-100 text-violet-700',
  SUPPLIER_DEPOSIT: 'bg-emerald-100 text-emerald-700',
};

export default function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const isOwner = session?.user?.role === 'OWNER';

  const { data: supplier, isLoading: loading, error } = useQuery({
    queryKey: queryKeys.supplier(id),
    queryFn: () => fetchJson<SupplierDetail>(`/api/suppliers/${id}`),
    enabled: !!id,
    staleTime: staleTimes.default,
  });

  const refreshSupplier = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.supplier(id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.suppliers('full') });
    queryClient.invalidateQueries({ queryKey: queryKeys.suppliers('summary') });
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    queryClient.invalidateQueries({ queryKey: ['financial'] });
  };

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [isDepositOpen, setIsDepositOpen] = useState(false);
  const [payAmount, setPayAmount] = useState(0);
  const [payNotes, setPayNotes] = useState('');
  const [depositAmount, setDepositAmount] = useState(0);
  const [depositNotes, setDepositNotes] = useState('');
  const [formData, setFormData] = useState({
    name: '', contactPerson: '', phone: '', email: '', address: '', balanceOwed: 0,
  });

  useEffect(() => {
    if (supplier) {
      setFormData({
        name: supplier.name,
        contactPerson: supplier.contactPerson || '',
        phone: supplier.phone || '',
        email: supplier.email || '',
        address: supplier.address || '',
        balanceOwed: supplier.balanceOwed ?? 0,
      });
    }
  }, [supplier]);

  const { run: handleEdit, loading: savingEdit } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/suppliers/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    });
    if (res.ok) {
      setIsEditOpen(false);
      refreshSupplier();
    } else {
      alert('Failed to update supplier');
    }
  });

  const { run: handleDelete, loading: deletingSupplier } = useAsyncAction(async () => {
    const res = await fetch(`/api/suppliers/${id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/suppliers');
    } else {
      alert('Failed to delete supplier');
    }
  });

  const openPayModal = () => {
    if (!supplier) return;
    setPayAmount(supplier.amountOwed);
    setPayNotes('');
    setIsPayOpen(true);
  };

  const { run: handlePayDebt, loading: paySubmitting } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    if (payAmount <= 0) return;
    try {
      const res = await fetch(`/api/suppliers/${id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: payAmount, notes: payNotes }),
      });
      if (res.ok) {
        setIsPayOpen(false);
        refreshSupplier();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Failed to record payment');
      }
    } catch {
      alert('Error recording payment');
    }
  });

  const openDepositModal = () => {
    setDepositAmount(0);
    setDepositNotes('');
    setIsDepositOpen(true);
  };

  const { run: handleDeposit, loading: depositSubmitting } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    if (depositAmount <= 0) return;
    try {
      const res = await fetch(`/api/suppliers/${id}/deposit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: depositAmount, notes: depositNotes }),
      });
      if (res.ok) {
        setIsDepositOpen(false);
        refreshSupplier();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Failed to record deposit');
      }
    } catch {
      alert('Error recording deposit');
    }
  });

  if (loading) {
    return (
      <AppShell>
        <div className="space-y-4 animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3"></div>
          <div className="h-40 bg-gray-200 rounded-2xl"></div>
          <div className="h-64 bg-gray-200 rounded-2xl"></div>
        </div>
      </AppShell>
    );
  }

  if (!supplier) {
    return (
      <AppShell>
        <div className="text-center py-20 text-slate-500">
          <p>{error?.message || 'Supplier not found.'}</p>
          <button onClick={() => router.push('/suppliers')} className="mt-4 text-blue-600 text-sm font-semibold">Back to suppliers</button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button onClick={() => router.push('/suppliers')} className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors">
            <ArrowLeft size={16} /> Back
          </button>
          {isOwner && (
            <div className="flex gap-2">
              <button onClick={() => setIsEditOpen(true)} className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                <Edit2 size={16} />
              </button>
              <button onClick={() => setIsDeleteOpen(true)} className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>

        {/* Header */}
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">{supplier.name}</h1>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
            <div className="bg-amber-50 border border-amber-100 rounded-xl p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-700">We owe them</p>
                  <p className="text-xl font-bold text-amber-800 font-mono mt-1">{formatGHC(supplier.amountOwed)}</p>
                  {supplier.balanceOwed > 0 && (
                    <p className="text-xs text-amber-600 mt-1">Includes {formatGHC(Math.max(0, supplier.balanceOwed))} recorded balance</p>
                  )}
                </div>
                {isOwner && supplier.amountOwed > 0 && (
                  <button
                    onClick={openPayModal}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-sm shrink-0"
                  >
                    <Wallet size={14} /> Pay Debt
                  </button>
                )}
              </div>
            </div>
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Deposit they hold</p>
                  <p className="text-xl font-bold text-emerald-800 font-mono mt-1">{formatGHC(supplier.depositBalance ?? 0)}</p>
                  <p className="text-xs text-emerald-600 mt-1">Prepaid for future goods — not netted against what we owe</p>
                </div>
                {isOwner && (
                  <button
                    onClick={openDepositModal}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-sm shrink-0"
                  >
                    <Banknote size={14} /> Deposit
                  </button>
                )}
              </div>
            </div>
            <div className="bg-sky-50 border border-sky-100 rounded-xl p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-sky-700">Total Purchased</p>
              <p className="text-xl font-bold text-sky-800 font-mono mt-1">{formatGHC(supplier.totalPurchased)}</p>
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Open Orders</p>
              <p className="text-xl font-bold text-blue-800 mt-1">{supplier.openOrders}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Contact details */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Contact Details</h2>
            <div className="space-y-3 text-sm">
              {supplier.contactPerson && (
                <div className="flex items-center gap-3 text-slate-700">
                  <User size={16} className="text-slate-400 shrink-0" />
                  {supplier.contactPerson}
                </div>
              )}
              {supplier.phone && (
                <div className="flex items-center gap-3 text-slate-700">
                  <Phone size={16} className="text-slate-400 shrink-0" />
                  {supplier.phone}
                </div>
              )}
              {supplier.email && (
                <div className="flex items-center gap-3 text-slate-700">
                  <Mail size={16} className="text-slate-400 shrink-0" />
                  {supplier.email}
                </div>
              )}
              {supplier.address && (
                <div className="flex items-start gap-3 text-slate-700">
                  <MapPin size={16} className="text-slate-400 shrink-0 mt-0.5" />
                  {supplier.address}
                </div>
              )}
              {!supplier.contactPerson && !supplier.phone && !supplier.email && !supplier.address && (
                <p className="text-slate-400 italic">No contact details added yet.</p>
              )}
            </div>
            <div className="pt-3 border-t border-gray-100 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-lg font-bold text-slate-900">{supplier.counts.orders}</p>
                <p className="text-[10px] uppercase font-bold text-slate-400">Orders</p>
              </div>
              <div>
                <p className="text-lg font-bold text-slate-900">{supplier.counts.stockIns}</p>
                <p className="text-[10px] uppercase font-bold text-slate-400">Deliveries</p>
              </div>
              <div>
                <p className="text-lg font-bold text-slate-900">{supplier.counts.items}</p>
                <p className="text-[10px] uppercase font-bold text-slate-400">Items</p>
              </div>
            </div>
          </div>

          {/* Activity timeline */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Activity with Supplier</h2>
            </div>
            {supplier.activity.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-sm">No activity yet.</div>
            ) : (
              <div className="divide-y divide-gray-100 max-h-[480px] overflow-y-auto">
                {supplier.activity.map(entry => (
                  <div key={`${entry.type}-${entry.id}`} className="px-5 py-4 flex items-start gap-4 hover:bg-slate-50/50 transition-colors">
                    <div className={`p-2 rounded-xl shrink-0 ${entry.type === 'ORDER' ? 'bg-sky-50' : entry.type === 'PAYMENT' ? 'bg-violet-50' : entry.type === 'DEPOSIT' ? 'bg-teal-50' : 'bg-emerald-50'}`}>
                      {entry.type === 'ORDER' ? <ClipboardList size={16} className="text-sky-600" /> : entry.type === 'PAYMENT' ? <Wallet size={16} className="text-violet-600" /> : entry.type === 'DEPOSIT' ? <Banknote size={16} className="text-teal-600" /> : <Package size={16} className="text-emerald-600" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-slate-900 text-sm">{entry.title}</p>
                        <span className={`font-mono text-sm font-bold shrink-0 ${entry.type === 'PAYMENT' ? 'text-violet-700' : entry.type === 'DEPOSIT' ? 'text-teal-700' : 'text-slate-700'}`}>
                          {entry.type === 'PAYMENT' ? `−${formatGHC(entry.amount)}` : formatGHC(entry.amount)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{entry.details}</p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${actionColors[entry.action] || 'bg-gray-100 text-gray-600'}`}>
                          {entry.action.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(entry.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Linked items */}
        {supplier.linkedItems.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
              <Boxes size={16} className="text-slate-400" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Linked Inventory Items</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {supplier.linkedItems.map(item => (
                <div key={item.id} className="px-5 py-3 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-900">{item.name}</span>
                  <span className="text-slate-500">{item.quantity} {item.unit} · {formatGHC(item.costPrice)}/unit</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {isEditOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl border border-gray-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-lg font-semibold">Edit Supplier</h2>
              <button onClick={() => setIsEditOpen(false)} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100"><X size={20} /></button>
            </div>
            <form onSubmit={handleEdit} className="p-5 space-y-4">
              {(['name', 'contactPerson', 'phone', 'email'] as const).map(field => (
                <div key={field}>
                  <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">{field === 'name' ? 'Company Name *' : field.replace(/([A-Z])/g, ' $1')}</label>
                  <input
                    required={field === 'name'}
                    type={field === 'email' ? 'email' : 'text'}
                    value={formData[field]}
                    onChange={e => setFormData({ ...formData, [field]: e.target.value })}
                    className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              ))}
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
                  className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm font-mono focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setIsEditOpen(false)} className="px-4 py-2 text-sm text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-xl">Cancel</button>
                <ActionButton type="submit" loading={savingEdit} loadingText="Saving..." className="px-4 py-2 text-sm text-white bg-blue-600 hover:bg-blue-700 rounded-xl disabled:opacity-60">Update</ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Debt Modal */}
      {isPayOpen && supplier && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl border border-gray-100">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-lg font-semibold">Pay Debt</h2>
              <button onClick={() => setIsPayOpen(false)} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100"><X size={20} /></button>
            </div>
            <form onSubmit={handlePayDebt} className="p-5 space-y-4">
              <p className="text-sm text-slate-600">Record payment to <span className="font-semibold">{supplier.name}</span></p>
              <p className="text-xs text-amber-700 font-medium">Outstanding: {formatGHC(supplier.amountOwed)}</p>
              <div>
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Payment Amount (GH₵)</label>
                <NumberInput min={0.01} max={supplier.amountOwed} step={0.01} required value={payAmount} onChange={setPayAmount} className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm font-mono font-bold focus:ring-2 focus:ring-emerald-500 outline-none" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Notes (Optional)</label>
                <input type="text" value={payNotes} onChange={e => setPayNotes(e.target.value)} placeholder="e.g. Bank transfer ref" className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setIsPayOpen(false)} className="px-4 py-2 text-sm text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-xl">Cancel</button>
                <ActionButton type="submit" loading={paySubmitting} loadingText="Processing..." className="px-4 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-xl">
                  Confirm Payment
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deposit Modal */}
      {isDepositOpen && supplier && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl border border-gray-100">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-lg font-semibold">Deposit for future goods</h2>
              <button onClick={() => setIsDepositOpen(false)} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100"><X size={20} /></button>
            </div>
            <form onSubmit={handleDeposit} className="p-5 space-y-4">
              <p className="text-sm text-slate-600">
                Give money to <span className="font-semibold">{supplier.name}</span> now. They will hold it until you take goods.
              </p>
              <p className="text-xs text-emerald-700 font-medium">Currently held: {formatGHC(supplier.depositBalance ?? 0)}</p>
              <div>
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Deposit Amount (GH₵)</label>
                <NumberInput min={0.01} step={0.01} required value={depositAmount} onChange={setDepositAmount} className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm font-mono font-bold focus:ring-2 focus:ring-teal-500 outline-none" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Notes (Optional)</label>
                <input type="text" value={depositNotes} onChange={e => setDepositNotes(e.target.value)} placeholder="e.g. Mobile money ref" className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 outline-none" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setIsDepositOpen(false)} className="px-4 py-2 text-sm text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-xl">Cancel</button>
                <ActionButton type="submit" loading={depositSubmitting} loadingText="Saving..." className="px-4 py-2 text-sm font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-xl">
                  Record Deposit
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {isDeleteOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl p-6 text-center space-y-4">
            <div className="w-12 h-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto">
              <Trash2 size={24} />
            </div>
            <h2 className="text-lg font-semibold">Delete {supplier.name}?</h2>
            <p className="text-sm text-gray-500">This cannot be undone.</p>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setIsDeleteOpen(false)} className="flex-1 px-4 py-2 text-sm text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-xl">Cancel</button>
              <ActionButton onClick={handleDelete} loading={deletingSupplier} loadingText="Deleting..." className="flex-1 px-4 py-2 text-sm text-white bg-red-600 hover:bg-red-700 rounded-xl disabled:opacity-60">Delete</ActionButton>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
