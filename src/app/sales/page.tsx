'use client';

import React, { useState, useEffect } from 'react';
import AppShell from '@/components/AppShell';
import NumberInput from '@/components/NumberInput';
import ActionButton from '@/components/ActionButton';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { useSession } from 'next-auth/react';
import { Plus, Trash2, X, Calendar, DollarSign, TrendingUp, PlusCircle } from 'lucide-react';

const formatGHC = (amount: number) =>
  `GH₵ ${amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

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

type SaleLine = {
  itemId: string;
  quantity: number;
  sellingPrice: number;
  costPrice: number;
};

const emptyLine = (): SaleLine => ({
  itemId: '',
  quantity: 1,
  sellingPrice: 0,
  costPrice: 0,
});

export default function SalesPage() {
  const { data: session } = useSession();
  const isOwner = session?.user?.role === 'OWNER';

  const [sales, setSales] = useState<Sale[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const todayStr = new Date().toISOString().split('T')[0];

  const [saleForm, setSaleForm] = useState({
    dispatchedAt: todayStr,
    customerReference: '',
    notes: '',
  });
  const [lineItems, setLineItems] = useState<SaleLine[]>([emptyLine()]);

  const fetchData = async () => {
    try {
      const [sRes, iRes] = await Promise.all([fetch('/api/stock-out'), fetch('/api/items')]);
      if (sRes.ok) setSales(await sRes.json());
      if (iRes.ok) setItems(await iRes.json());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setSaleForm(prev => ({ ...prev, [name]: value }));
  };

  const updateLineItem = (index: number, field: keyof SaleLine, value: string | number) => {
    const newLines = [...lineItems];
    newLines[index] = { ...newLines[index], [field]: value };
    if (field === 'itemId') {
      const selected = items.find(i => i.id === value);
      if (selected) {
        newLines[index].sellingPrice = selected.sellingPrice;
        newLines[index].costPrice = selected.costPrice;
      }
    }
    setLineItems(newLines);
  };

  const addLineItem = () => setLineItems(prev => [...prev, emptyLine()]);

  const removeLineItem = (index: number) => {
    if (lineItems.length <= 1) return;
    setLineItems(prev => prev.filter((_, i) => i !== index));
  };

  const getItem = (itemId: string) => items.find(i => i.id === itemId);

  const lineTotal = (line: SaleLine) => line.quantity * line.sellingPrice;
  const lineProfit = (line: SaleLine) => line.quantity * (line.sellingPrice - line.costPrice);
  const grandTotal = lineItems.reduce((sum, l) => sum + lineTotal(l), 0);
  const grandProfit = lineItems.reduce((sum, l) => sum + lineProfit(l), 0);

  const { run: submitForm, loading: submittingSale } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const validLines = lineItems.filter(l => l.itemId && l.quantity > 0);
    if (validLines.length === 0) return setErrorMsg('Add at least one item to sell');

    for (const line of validLines) {
      const item = getItem(line.itemId);
      if (!item) return setErrorMsg('Invalid item selected');
      if (line.quantity > item.quantity) {
        return setErrorMsg(`Not enough stock for ${item.name} (available: ${item.quantity} ${item.unit})`);
      }
    }

    try {
      const payload = {
        dispatchedAt: new Date(saleForm.dispatchedAt).toISOString(),
        customerReference: saleForm.customerReference || undefined,
        notes: saleForm.notes || undefined,
        items: validLines.map(l => ({
          itemId: l.itemId,
          quantity: Number(l.quantity),
          sellingPrice: Number(l.sellingPrice),
        })),
      };

      const res = await fetch('/api/stock-out', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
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
  });

  const { run: deleteSale, loading: deletingSale } = useAsyncAction(async (id: string) => {
    if (!confirm('Are you sure you want to delete this sale record?')) return;
    try {
      const res = await fetch(`/api/stock-out/${id}`, { method: 'DELETE' });
      if (res.ok) fetchData();
      else alert('Failed to delete sale');
    } catch {
      alert('Error deleting sale');
    }
  });

  const openModal = () => {
    setSaleForm({
      dispatchedAt: todayStr,
      customerReference: '',
      notes: '',
    });
    setLineItems([emptyLine()]);
    setErrorMsg('');
    setIsModalOpen(true);
  };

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
          <button
            onClick={openModal}
            className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl text-sm font-semibold shadow-sm transition-all shrink-0"
          >
            <Plus size={16} /> Record Sale
          </button>
        </div>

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
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  Total Commission / Profit
                </p>
                <p className="text-xl font-bold text-emerald-600 font-mono">{formatGHC(totalCommission)}</p>
              </div>
            </div>
          )}
        </div>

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
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24" /></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-32" /></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-12" /></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-16" /></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-20" /></td>
                      {isOwner && <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-16" /></td>}
                      {isOwner && <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-16" /></td>}
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-20" /></td>
                      {isOwner && <td className="px-6 py-4" />}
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
                        {new Date(s.dispatchedAt).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-900">{s.item?.name}</td>
                      <td className="px-6 py-4 text-slate-700">
                        {s.quantity} {s.item?.unit || 'pcs'}
                      </td>
                      <td className="px-6 py-4 font-mono">{formatGHC(s.sellingPrice)}</td>
                      <td className="px-6 py-4 font-mono font-bold text-slate-900">{formatGHC(s.totalAmount)}</td>
                      {isOwner && (
                        <td className="px-6 py-4 font-mono text-gray-500">{formatGHC(s.costPrice)}</td>
                      )}
                      {isOwner && (
                        <td className="px-6 py-4 font-mono font-bold text-emerald-600">
                          +{formatGHC(s.profit || 0)}
                        </td>
                      )}
                      <td className="px-6 py-4 text-gray-400">{s.customerReference || '-'}</td>
                      {isOwner && (
                        <td className="px-6 py-4 text-right">
                          <ActionButton
                            onClick={() => deleteSale(s.id)}
                            loading={deletingSale}
                            disabled={deletingSale}
                            className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-50"
                          >
                            <Trash2 size={16} />
                          </ActionButton>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-100">
              <div className="flex justify-between items-center p-6 border-b border-gray-100">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Record Sale</h2>
                  <p className="text-sm text-slate-500 mt-0.5">Add multiple items to one transaction</p>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={submitForm} className="p-6">
                {errorMsg && (
                  <div className="mb-4 p-3 bg-rose-50 text-rose-700 border border-rose-100 rounded-xl text-sm font-medium">
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-amber-600" /> Transaction Date
                    </label>
                    <input
                      type="date"
                      required
                      name="dispatchedAt"
                      value={saleForm.dispatchedAt}
                      onChange={handleFormChange}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                      Customer / Project Reference
                    </label>
                    <input
                      name="customerReference"
                      placeholder="e.g. Ama Osei / Site A"
                      value={saleForm.customerReference}
                      onChange={handleFormChange}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 transition-all"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                      Notes (Optional)
                    </label>
                    <textarea
                      name="notes"
                      value={saleForm.notes}
                      onChange={handleFormChange}
                      rows={2}
                      placeholder="Any notes for this sale..."
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 transition-all resize-none"
                    />
                  </div>
                </div>

                <div className="mb-4 flex items-center justify-between border-t border-slate-100 pt-4">
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Sale Items</h3>
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="text-sm text-amber-700 hover:text-amber-800 flex items-center gap-1.5 font-bold bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-xl transition-colors"
                  >
                    <PlusCircle size={16} /> Add Item
                  </button>
                </div>

                <div className="space-y-3 mb-6">
                  {lineItems.map((line, idx) => {
                    const item = getItem(line.itemId);
                    const overStock = item && line.quantity > item.quantity;
                    return (
                      <div
                        key={idx}
                        className={`bg-slate-50 p-3.5 rounded-xl border ${overStock ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'}`}
                      >
                        <div className="flex gap-3 items-start flex-wrap sm:flex-nowrap">
                          <div className="flex-1 min-w-[180px]">
                            <label className="block text-xs font-bold text-slate-700 mb-1">Item</label>
                            <select
                              required
                              value={line.itemId}
                              onChange={e => updateLineItem(idx, 'itemId', e.target.value)}
                              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 bg-white"
                            >
                              <option value="" disabled>
                                Select item...
                              </option>
                              {items.map(i => (
                                <option key={i.id} value={i.id}>
                                  {i.name} ({i.quantity} {i.unit} available)
                                </option>
                              ))}
                            </select>
                            {item && (
                              <p className={`text-[11px] mt-1 font-medium ${overStock ? 'text-rose-600' : 'text-slate-400'}`}>
                                {overStock
                                  ? `Only ${item.quantity} ${item.unit} in stock`
                                  : `${item.quantity} ${item.unit} available`}
                              </p>
                            )}
                          </div>
                          <div className="w-20">
                            <label className="block text-xs font-bold text-slate-700 mb-1">Qty</label>
                            <NumberInput
                              integer
                              min={1}
                              required
                              value={line.quantity}
                              onChange={v => updateLineItem(idx, 'quantity', v)}
                              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 bg-white"
                            />
                          </div>
                          <div className="w-28">
                            <label className="block text-xs font-bold text-slate-700 mb-1">Sell Price</label>
                            <NumberInput
                              step={0.01}
                              min={0}
                              required
                              value={line.sellingPrice}
                              onChange={v => updateLineItem(idx, 'sellingPrice', v)}
                              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 bg-white font-mono"
                            />
                          </div>
                          <div className="w-28">
                            <label className="block text-xs font-bold text-slate-700 mb-1">Line Total</label>
                            <input
                              type="text"
                              readOnly
                              value={formatGHC(lineTotal(line))}
                              className="w-full px-3 py-2 border border-transparent bg-transparent text-sm font-bold text-slate-900 font-mono"
                            />
                          </div>
                          <div className="pt-6">
                            <button
                              type="button"
                              onClick={() => removeLineItem(idx)}
                              disabled={lineItems.length <= 1}
                              className="text-slate-400 hover:text-red-600 p-1 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                            >
                              <X size={20} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-6 border-t border-gray-100">
                  <div className="bg-slate-50 p-4 rounded-xl space-y-2 flex-1">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-semibold text-gray-500 uppercase">Total Sale Amount</span>
                      <span className="text-2xl font-bold text-slate-900 font-mono">{formatGHC(grandTotal)}</span>
                    </div>
                    {isOwner && (
                      <div className="flex justify-between items-center pt-2 border-t border-gray-200/60">
                        <span className="text-xs font-semibold text-emerald-600 uppercase">Commission / Profit</span>
                        <span className="text-base font-bold text-emerald-600 font-mono">
                          +{formatGHC(grandProfit)}
                        </span>
                      </div>
                    )}
                    <p className="text-[11px] text-slate-400">
                      {lineItems.filter(l => l.itemId).length} item
                      {lineItems.filter(l => l.itemId).length !== 1 ? 's' : ''} in this sale
                    </p>
                  </div>
                  <div className="flex gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
                    >
                      Cancel
                    </button>
                    <ActionButton
                      type="submit"
                      loading={submittingSale}
                      loadingText="Saving..."
                      disabled={submittingSale || grandTotal <= 0}
                      className="px-6 py-2.5 text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-all shadow-sm disabled:opacity-50"
                    >
                      Record Sale
                    </ActionButton>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
