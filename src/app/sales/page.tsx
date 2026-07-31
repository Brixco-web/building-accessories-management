'use client';

import React, { useState, useEffect } from 'react';
import AppShell from '@/components/AppShell';
import { useSession } from 'next-auth/react';
import { Plus, Trash2, X } from 'lucide-react';

const formatGHC = (amount: number) => `GH₵ ${amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type Sale = {
  id: string;
  item: { name: string; sellingPrice: number };
  quantity: number;
  totalAmount: number;
  customerReference: string;
  date: string;
};

type Item = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  sellingPrice: number;
};

export default function SalesPage() {
  const { data: session } = useSession();
  const isOwner = session?.user?.role === 'OWNER';

  const [sales, setSales] = useState<Sale[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [formData, setFormData] = useState({
    itemId: '',
    quantity: 1,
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
    fetchData();
  }, []);

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setErrorMsg('');
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const selectedItem = items.find(i => i.id === formData.itemId);
  const totalAmount = selectedItem ? selectedItem.sellingPrice * Number(formData.quantity) : 0;

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;

    if (Number(formData.quantity) > selectedItem.quantity) {
      setErrorMsg(`Insufficient stock! Only ${selectedItem.quantity} ${selectedItem.unit} available.`);
      return;
    }

    try {
      const res = await fetch('/api/stock-out', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: formData.itemId,
          quantity: Number(formData.quantity),
          customerReference: formData.customerReference,
          notes: formData.notes
        })
      });

      if (res.ok) {
        setIsModalOpen(false);
        fetchData();
      } else {
        const errorData = await res.json();
        setErrorMsg(errorData.error || 'Failed to record sale');
      }
    } catch (err) {
      setErrorMsg('Error recording sale');
    }
  };

  const deleteSale = async (id: string) => {
    if (!confirm('Delete this sale record?')) return;
    try {
      const res = await fetch(`/api/stock-out/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchData();
      } else {
        alert('Failed to delete sale');
      }
    } catch (err) {
      alert('Error deleting sale');
    }
  };

  const openModal = () => {
    setFormData({ itemId: '', quantity: 1, customerReference: '', notes: '' });
    setErrorMsg('');
    setIsModalOpen(true);
  };

  return (
    <AppShell>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Sales / Stock-Out</h1>
          <button onClick={openModal} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
            <Plus size={16} /> Record New Sale
          </button>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-600">
              <thead className="bg-gray-50 text-xs uppercase font-medium text-gray-500 border-b border-gray-100">
                <tr>
                  <th className="px-6 py-4">Item Name</th>
                  <th className="px-6 py-4">Qty</th>
                  <th className="px-6 py-4">Selling Price</th>
                  <th className="px-6 py-4">Total Amount</th>
                  <th className="px-6 py-4">Reference</th>
                  <th className="px-6 py-4">Date</th>
                  {isOwner && <th className="px-6 py-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  [...Array(3)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-32"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-12"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-16"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                      {isOwner && <td className="px-6 py-4"></td>}
                    </tr>
                  ))
                ) : sales.length === 0 ? (
                  <tr>
                    <td colSpan={isOwner ? 7 : 6} className="px-6 py-12 text-center text-gray-500">
                      No sales recorded yet.
                    </td>
                  </tr>
                ) : (
                  sales.map(s => (
                    <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-medium text-gray-800">{s.item?.name}</td>
                      <td className="px-6 py-4">{s.quantity}</td>
                      <td className="px-6 py-4">{formatGHC(s.item?.sellingPrice || 0)}</td>
                      <td className="px-6 py-4 font-medium text-gray-900">{formatGHC(s.totalAmount)}</td>
                      <td className="px-6 py-4">{s.customerReference || '-'}</td>
                      <td className="px-6 py-4">{new Date(s.date).toLocaleString()}</td>
                      {isOwner && (
                        <td className="px-6 py-4 text-right">
                          <button onClick={() => deleteSale(s.id)} className="p-1 text-gray-400 hover:text-red-600 transition-colors">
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-xl">
              <div className="flex justify-between items-center p-6 border-b border-gray-100">
                <h2 className="text-xl font-semibold text-gray-800">Record Sale</h2>
                <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
              </div>
              
              <form onSubmit={submitForm} className="p-6 space-y-4">
                {errorMsg && (
                  <div className="p-3 bg-red-50 text-red-700 border border-red-100 rounded-lg text-sm font-medium">
                    {errorMsg}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Select Item</label>
                  <select required name="itemId" value={formData.itemId} onChange={handleFormChange} className="w-full px-3 py-2 border rounded-lg text-sm">
                    <option value="" disabled>Choose an item...</option>
                    {items.map(i => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.quantity} {i.unit} available)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Quantity</label>
                  <input type="number" min="1" required name="quantity" value={formData.quantity} onChange={handleFormChange} className="w-full px-3 py-2 border rounded-lg text-sm" />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Customer / Project Reference (Optional)</label>
                  <input name="customerReference" value={formData.customerReference} onChange={handleFormChange} className="w-full px-3 py-2 border rounded-lg text-sm" />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Notes (Optional)</label>
                  <textarea name="notes" value={formData.notes} onChange={handleFormChange} rows={3} className="w-full px-3 py-2 border rounded-lg text-sm resize-none" />
                </div>

                <div className="pt-4 border-t border-gray-100 mt-6">
                  <div className="flex justify-between items-center mb-6">
                    <span className="text-gray-500 font-medium">Total Amount</span>
                    <span className="text-2xl font-bold text-blue-600">{formatGHC(totalAmount)}</span>
                  </div>
                  
                  <div className="flex gap-3 justify-end">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                    <button type="submit" disabled={!selectedItem} className="px-6 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50">
                      Record Sale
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
