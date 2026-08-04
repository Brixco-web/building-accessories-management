'use client';

import React, { useState, useEffect } from 'react';
import AppShell from '@/components/AppShell';
import { useSession } from 'next-auth/react';
import { Plus, Trash2, X, Calendar, DollarSign, TrendingUp } from 'lucide-react';

const formatGHC = (amount: number) => `GH₵ ${amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type Sale = {
  id: string;
  item: { name: string; unit: string };
  quantity: number;
  sellingPrice: number;
  costPrice: number;
  totalAmount: number;
  profit: number;
  customerReference?: string;
  dispatchedAt: string;
};

type Item = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  sellingPrice: number;
  costPrice: number;
};

export default function SalesPage() {
  const { data: session } = useSession();
  const isOwner = session?.user?.role === 'OWNER';

  const [sales, setSales] = useState<Sale[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const todayStr = new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    itemId: '',
    quantity: 1,
    sellingPrice: 0,
    costPrice: 0,
    dispatchedAt: todayStr,
    customerReference: '',
    notes: ''
  });

  const fetchData = async () => {
    try {
      const [sRes, iRes] = await Promise.all([
        fetch('/api/stock-out'),
        fetch('/api/items')
      ]);
      if (sRes.ok) setSales(await sRes.json());
      if (iRes.ok) setItems(await iRes.json());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    Promise.all([
      fetch('/api/stock-out'),
      fetch('/api/items')
    ]).then(async ([sRes, iRes]) => {
      if (!ignore) {
        if (sRes.ok) setSales(await sRes.json());
        if (iRes.ok) setItems(await iRes.json());
        setLoading(false);
      }
    }).catch(() => {
      if (!ignore) setLoading(false);
    });
    return () => { ignore = true; };
  }, []);

  const handleItemSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value;
    const selected = items.find(i => i.id === selectedId);
    setFormData(prev => ({
      ...prev,
      itemId: selectedId,
      sellingPrice: selected?.sellingPrice || 0,
      costPrice: selected?.costPrice || 0
    }));
  };

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const selectedItem = items.find(i => i.id === formData.itemId);
  const totalAmount = Number(formData.quantity) * Number(formData.sellingPrice);
  const totalCost = Number(formData.quantity) * Number(formData.costPrice);
  const commissionProfit = totalAmount - totalCost;

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!formData.itemId) return setErrorMsg('Please select an item');
    if (Number(formData.quantity) <= 0) return setErrorMsg('Quantity must be greater than 0');

    try {
      const payload = {
        itemId: formData.itemId,
        quantity: Number(formData.quantity),
        sellingPrice: Number(formData.sellingPrice),
        costPrice: Number(formData.costPrice),
        dispatchedAt: new Date(formData.dispatchedAt).toISOString(),
        customerReference: formData.customerReference,
        notes: formData.notes
      };

      const res = await fetch('/api/stock-out', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setIsModalOpen(false);
        fetchData();
      } else {
        const data = await res.json();
        setErrorMsg(data.error || 'Failed to record sale');
      }
    } catch {
      setErrorMsg('An error occurred while saving the sale');
    }
  };

  const deleteSale = async (id: string) => {
    if (!confirm('Are you sure you want to delete this sale record?')) return;
    try {
      const res = await fetch(`/api/stock-out/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchData();
      } else {
        alert('Failed to delete sale');
      }
    } catch {
      alert('Error deleting sale');
    }
  };

  const openModal = () => {
    setFormData({
      itemId: '',
      quantity: 1,
      sellingPrice: 0,
      costPrice: 0,
      dispatchedAt: todayStr,
      customerReference: '',
      notes: ''
    });
    setErrorMsg('');
    setIsModalOpen(true);
  };

  // Summary Totals
  const totalSalesAmount = sales.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalCommission = sales.reduce((sum, s) => sum + (s.profit || 0), 0);

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Sales &amp; Commission Ledger</h1>
            <p className="text-sm text-slate-500 mt-0.5">Record sales and track market price commission per item</p>
          </div>
          <button onClick={openModal} className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl text-sm font-semibold shadow-sm transition-all shrink-0">
            <Plus size={16} /> Record Sale
          </button>
        </div>

        {/* Summary Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-amber-50 rounded-xl text-amber-600">
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Total Revenue</p>
              <p className="text-xl font-bold text-slate-900 font-mono">{formatGHC(totalSalesAmount)}</p>
            </div>
          </div>

          {isOwner && (
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
              <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Total Commission / Profit</p>
                <p className="text-xl font-bold text-emerald-600 font-mono">{formatGHC(totalCommission)}</p>
              </div>
            </div>
          )}
        </div>

        {/* Sales Table (Matches Client's Manual Ledger) */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-600 whitespace-nowrap">
              <thead className="bg-gray-50 text-xs uppercase font-semibold text-gray-500 border-b border-gray-100">
                <tr>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Item Name</th>
                  <th className="px-6 py-4">Qty</th>
                  <th className="px-6 py-4">Price (Selling)</th>
                  <th className="px-6 py-4 font-bold text-slate-900">Total</th>
                  {isOwner && <th className="px-6 py-4">Market Price</th>}
                  {isOwner && <th className="px-6 py-4 font-bold text-emerald-600">Commission</th>}
                  <th className="px-6 py-4">Reference</th>
                  {isOwner && <th className="px-6 py-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  [...Array(3)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-32"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-12"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-16"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-20"></div></td>
                      {isOwner && <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-16"></div></td>}
                      {isOwner && <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-16"></div></td>}
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-20"></div></td>
                      {isOwner && <td className="px-6 py-4"></td>}
                    </tr>
                  ))
                ) : sales.length === 0 ? (
                  <tr>
                    <td colSpan={isOwner ? 9 : 6} className="px-6 py-12 text-center text-gray-400">
                      No sales recorded yet.
                    </td>
                  </tr>
                ) : (
                  sales.map(s => (
                    <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 text-gray-500 font-medium">
                        {new Date(s.dispatchedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-900">{s.item?.name}</td>
                      <td className="px-6 py-4 text-slate-700">{s.quantity} {s.item?.unit || 'pcs'}</td>
                      <td className="px-6 py-4 font-mono">{formatGHC(s.sellingPrice)}</td>
                      <td className="px-6 py-4 font-mono font-bold text-slate-900">{formatGHC(s.totalAmount)}</td>
                      {isOwner && <td className="px-6 py-4 font-mono text-gray-500">{formatGHC(s.costPrice)}</td>}
                      {isOwner && (
                        <td className="px-6 py-4 font-mono font-bold text-emerald-600">
                          +{formatGHC(s.profit || 0)}
                        </td>
                      )}
                      <td className="px-6 py-4 text-gray-400">{s.customerReference || '-'}</td>
                      {isOwner && (
                        <td className="px-6 py-4 text-right">
                          <button onClick={() => deleteSale(s.id)} className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors">
                            <Trash2 size={16} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Form */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-100">
              <div className="flex justify-between items-center p-6 border-b border-gray-100">
                <h2 className="text-xl font-bold text-slate-900">Record Sale</h2>
                <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
              </div>
              
              <form onSubmit={submitForm} className="p-6 space-y-4">
                {errorMsg && (
                  <div className="p-3 bg-rose-50 text-rose-700 border border-rose-100 rounded-xl text-sm font-medium">
                    {errorMsg}
                  </div>
                )}

                {/* Date Selector (Allows historical record backdating) */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-600" /> Transaction Date
                  </label>
                  <input
                    type="date"
                    required
                    name="dispatchedAt"
                    value={formData.dispatchedAt}
                    onChange={handleFormChange}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 transition-all"
                  />
                  <p className="text-[11px] font-medium text-slate-500 mt-1">Change date if logging past records from paper logbook</p>
                </div>

                {/* Item Selection */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Select Item</label>
                  <select required name="itemId" value={formData.itemId} onChange={handleItemSelect} className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 transition-all">
                    <option value="" disabled>Choose an item...</option>
                    {items.map(i => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.quantity} {i.unit} available)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quantity */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    required
                    name="quantity"
                    value={formData.quantity}
                    onChange={handleFormChange}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 transition-all"
                  />
                </div>

                {/* Selling Price & Market Price */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Selling Price (GH₵)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      name="sellingPrice"
                      value={formData.sellingPrice}
                      onChange={handleFormChange}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 transition-all font-mono"
                    />
                  </div>

                  {isOwner && (
                    <div>
                      <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Market/Cost Price (GH₵)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        name="costPrice"
                        value={formData.costPrice}
                        onChange={handleFormChange}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 transition-all font-mono"
                      />
                    </div>
                  )}
                </div>

                {/* Customer Reference */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Customer / Project Reference (Optional)</label>
                  <input
                    name="customerReference"
                    placeholder="e.g. Ama Osei / Site A"
                    value={formData.customerReference}
                    onChange={handleFormChange}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 transition-all"
                  />
                </div>

                {/* Calculated Totals Box */}
                <div className="pt-4 border-t border-gray-100 bg-slate-50 p-4 rounded-xl space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-semibold text-gray-500 uppercase">Total Sale Amount</span>
                    <span className="text-xl font-bold text-slate-900 font-mono">{formatGHC(totalAmount)}</span>
                  </div>

                  {isOwner && (
                    <div className="flex justify-between items-center pt-2 border-t border-gray-200/60">
                      <span className="text-xs font-semibold text-emerald-600 uppercase">Commission / Profit</span>
                      <span className="text-base font-bold text-emerald-600 font-mono">+{formatGHC(commissionProfit)}</span>
                    </div>
                  )}
                </div>

                <div className="flex gap-3 justify-end pt-2">
                  <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors">
                    Cancel
                  </button>
                  <button type="submit" disabled={!selectedItem} className="px-6 py-2.5 text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-all shadow-sm disabled:opacity-50">
                    Record Sale
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
