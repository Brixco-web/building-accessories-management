'use client';

import React, { useState, useEffect } from 'react';
import AppShell from '@/components/AppShell';
import { useSession } from 'next-auth/react';
import { Plus, Trash2, X, PlusCircle } from 'lucide-react';

const formatGHC = (amount: number | undefined | null) =>
  `GH₵ ${(amount ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type StockInRecord = {
  id: string;
  referenceNumber: string;
  supplier: { name: string };
  receivedDate?: string;
  createdAt?: string;
  totalCost?: number;
  items?: unknown[];
};

type Delivery = {
  id: string;
  referenceNumber: string;
  supplier: { name: string };
  date: string;
  lines: number;
  totalAmount: number;
};

const mapDeliveries = (records: StockInRecord[]): Delivery[] =>
  records.map(r => ({
    id: r.id,
    referenceNumber: r.referenceNumber,
    supplier: r.supplier,
    date: r.receivedDate || r.createdAt || new Date().toISOString(),
    lines: r.items?.length ?? 0,
    totalAmount: r.totalCost ?? 0,
  }));

type Item = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
};

type Supplier = {
  id: string;
  name: string;
};

export default function StockInPage() {
  const { data: session } = useSession();
  const isOwner = session?.user?.role === 'OWNER';

  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const [formData, setFormData] = useState({
    referenceNumber: '',
    supplierId: '',
    receivedDate: new Date().toISOString().split('T')[0],
    notes: ''
  });

  const [lineItems, setLineItems] = useState([{ itemId: '', quantity: 1, unitCost: 0 }]);

  const fetchData = async () => {
    try {
      const [dRes, iRes, sRes] = await Promise.all([
        fetch('/api/stock-in'),
        fetch('/api/items'),
        fetch('/api/suppliers')
      ]);
      if (dRes.ok) setDeliveries(mapDeliveries(await dRes.json()));
      if (iRes.ok) setItems(await iRes.json());
      if (sRes.ok) setSuppliers(await sRes.json());
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    const run = async () => {
      try {
        const [dRes, iRes, sRes] = await Promise.all([
          fetch('/api/stock-in'),
          fetch('/api/items'),
          fetch('/api/suppliers')
        ]);
        if (!ignore) {
          if (dRes.ok) setDeliveries(mapDeliveries(await dRes.json()));
          if (iRes.ok) setItems(await iRes.json());
          if (sRes.ok) setSuppliers(await sRes.json());
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    run();
    return () => { ignore = true; };
  }, []);

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const updateLineItem = (index: number, field: string, value: string | number) => {
    const newLines = [...lineItems];
    newLines[index] = { ...newLines[index], [field]: value };
    setLineItems(newLines);
  };

  const addLineItem = () => setLineItems([...lineItems, { itemId: '', quantity: 1, unitCost: 0 }]);
  const removeLineItem = (index: number) => setLineItems(lineItems.filter((_, i) => i !== index));

  const grandTotal = lineItems.reduce((acc, line) => acc + (line.quantity * line.unitCost), 0);

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lineItems.length === 0) return alert('At least one item required');
    if (lineItems.some(l => !l.itemId || l.quantity <= 0 || l.unitCost < 0)) return alert('Invalid line item data');

    try {
      const payload = {
        referenceNumber: formData.referenceNumber,
        supplierId: formData.supplierId,
        receivedDate: new Date(formData.receivedDate).toISOString(),
        notes: formData.notes,
        items: lineItems.map(l => ({
          itemId: l.itemId,
          quantity: Number(l.quantity),
          unitCost: Number(l.unitCost)
        }))
      };

      const res = await fetch('/api/stock-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setIsModalOpen(false);
        fetchData();
        alert('Delivery recorded successfully!');
      } else {
        alert('Failed to record delivery');
      }
    } catch {
      alert('Error saving delivery');
    }
  };

  const deleteDelivery = async (id: string) => {
    if (!confirm('Delete this delivery record?')) return;
    try {
      const res = await fetch(`/api/stock-in/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchData();
      } else {
        alert('Failed to delete');
      }
    } catch {
      alert('Error deleting');
    }
  };

  const openModal = () => {
    setFormData({
      referenceNumber: '',
      supplierId: suppliers[0]?.id || '',
      receivedDate: new Date().toISOString().split('T')[0],
      notes: ''
    });
    setLineItems([{ itemId: '', quantity: 1, unitCost: 0 }]);
    setIsModalOpen(true);
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Stock-In (Deliveries)</h1>
            <p className="text-sm text-slate-500 mt-0.5">Log incoming deliveries from suppliers</p>
          </div>
          <button onClick={openModal} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-sm shrink-0">
            <Plus size={16} /> Record New Delivery
          </button>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-slate-50 text-xs uppercase font-bold text-slate-500 border-b border-gray-100">
                <tr>
                  <th className="px-5 py-3.5">Invoice Ref</th>
                  <th className="px-5 py-3.5">Supplier</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Lines</th>
                  <th className="px-5 py-3.5">Total Amount</th>
                  {isOwner && <th className="px-5 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  [...Array(3)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                      <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-32"></div></td>
                      <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                      <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-12"></div></td>
                      <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                      {isOwner && <td className="px-5 py-4"></td>}
                    </tr>
                  ))
                ) : deliveries.length === 0 ? (
                  <tr>
                    <td colSpan={isOwner ? 6 : 5} className="px-6 py-12 text-center text-gray-400 text-sm">
                      No deliveries recorded yet.
                    </td>
                  </tr>
                ) : (
                  deliveries.map(d => (
                    <tr key={d.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-4 font-semibold text-slate-900">{d.referenceNumber}</td>
                      <td className="px-5 py-4 text-slate-600">{d.supplier?.name || 'Unknown'}</td>
                      <td className="px-5 py-4 text-slate-500">{new Date(d.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                      <td className="px-5 py-4 text-slate-600">{d.lines}</td>
                      <td className="px-5 py-4 font-semibold text-slate-900 font-mono">{formatGHC(d.totalAmount)}</td>
                      {isOwner && (
                        <td className="px-5 py-4 text-right">
                          <button onClick={() => deleteDelivery(d.id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                            <Trash2 size={15} />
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-xl">
              <div className="flex justify-between items-center p-6 border-b border-gray-100">
                <h2 className="text-xl font-semibold text-gray-800">Record New Delivery</h2>
                <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
              </div>
              
              <form onSubmit={submitForm} className="p-6">
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Invoice Ref / Note No.</label>
                    <input required name="referenceNumber" value={formData.referenceNumber} onChange={handleFormChange} placeholder="e.g. INV-2026-004" className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 outline-none transition-all" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Supplier</label>
                    <select required name="supplierId" value={formData.supplierId} onChange={handleFormChange} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 outline-none transition-all">
                      <option value="" disabled>Select supplier...</option>
                      {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Date Received</label>
                    <input type="date" required name="receivedDate" value={formData.receivedDate} onChange={handleFormChange} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 outline-none transition-all" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Notes (Optional)</label>
                    <textarea name="notes" value={formData.notes} onChange={handleFormChange} rows={2} placeholder="Delivery notes..." className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 outline-none transition-all resize-none" />
                  </div>
                </div>

                <div className="mb-4 flex items-center justify-between border-t border-slate-100 pt-4">
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Line Items</h3>
                  <button type="button" onClick={addLineItem} className="text-sm text-emerald-700 hover:text-emerald-800 flex items-center gap-1.5 font-bold bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-xl transition-colors">
                    <PlusCircle size={16} /> Add Item
                  </button>
                </div>

                <div className="space-y-3 mb-6">
                  {lineItems.map((line, idx) => (
                    <div key={idx} className="flex gap-3 items-start bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                      <div className="flex-1">
                        <label className="block text-xs font-bold text-slate-700 mb-1">Item</label>
                        <select required value={line.itemId} onChange={e => updateLineItem(idx, 'itemId', e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 bg-white">
                          <option value="" disabled>Select item...</option>
                          {items.map(i => <option key={i.id} value={i.id}>{i.name} (Stock: {i.quantity} {i.unit})</option>)}
                        </select>
                      </div>
                      <div className="w-24">
                        <label className="block text-xs font-bold text-slate-700 mb-1">Qty</label>
                        <input type="number" min="1" required value={line.quantity} onChange={e => updateLineItem(idx, 'quantity', Number(e.target.value))} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 bg-white" />
                      </div>
                      <div className="w-32">
                        <label className="block text-xs font-bold text-slate-700 mb-1">Unit Cost (GH₵)</label>
                        <input type="number" min="0" step="0.01" required value={line.unitCost} onChange={e => updateLineItem(idx, 'unitCost', Number(e.target.value))} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 bg-white font-mono" />
                      </div>
                      <div className="w-32">
                        <label className="block text-xs font-bold text-slate-700 mb-1">Line Total</label>
                        <input type="text" readOnly value={formatGHC(line.quantity * line.unitCost)} className="w-full px-3 py-2 border border-transparent bg-transparent text-sm font-bold text-slate-900 font-mono" />
                      </div>
                      <div className="pt-6">
                        <button type="button" onClick={() => removeLineItem(idx)} className="text-slate-400 hover:text-red-600 p-1 hover:bg-red-50 rounded-lg transition-colors">
                          <X size={20} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between items-center pt-6 border-t border-gray-100">
                  <div>
                    <span className="text-gray-500 text-sm">Grand Total</span>
                    <div className="text-2xl font-bold text-blue-600">{formatGHC(grandTotal)}</div>
                  </div>
                  <div className="flex gap-3">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                    <button type="submit" className="px-6 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-sm">
                      Save Delivery & Update Stock
                    </button>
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
