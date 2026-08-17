/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import React, { useState, useMemo } from 'react';
import AppShell from '@/components/AppShell';
import NumberInput from '@/components/NumberInput';
import PaymentModal, { PaymentContext } from '@/components/PaymentModal';
import ActionButton from '@/components/ActionButton';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { useSession } from 'next-auth/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchJson } from '@/lib/api/client';
import { queryKeys, staleTimes } from '@/lib/api/query-keys';
import { Search, Plus, Edit2, Trash2, X, PackagePlus } from 'lucide-react';

type Category = {
  id: string;
  name: string;
};

type Item = {
  id: string;
  name: string;
  categoryId: string;
  category?: Category;
  supplierId?: string | null;
  supplier?: Supplier;
  unit: string;
  quantity: number;
  sellingPrice: number;
  costPrice: number;
  minThreshold: number;
  location?: string;
};

type Supplier = {
  id: string;
  name: string;
};

const formatGHC = (amount: number) => `GH₵ ${amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function InventoryPage() {
  const { data: session } = useSession();
  const isOwner = session?.user?.role === 'OWNER';
  const queryClient = useQueryClient();

  const { data: items = [], isLoading: itemsLoading } = useQuery({
    queryKey: queryKeys.items('full'),
    queryFn: () => fetchJson<Item[]>('/api/items'),
    staleTime: staleTimes.itemsFull,
  });

  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => fetchJson<Category[]>('/api/categories'),
    staleTime: staleTimes.categories,
  });

  const { data: suppliers = [], isLoading: suppliersLoading } = useQuery({
    queryKey: queryKeys.suppliers('summary'),
    queryFn: () => fetchJson<Supplier[]>('/api/suppliers?mode=summary'),
    staleTime: staleTimes.suppliersSummary,
  });

  const loading = itemsLoading || categoriesLoading || suppliersLoading;

  const refreshInventoryData = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.items('full') });
    queryClient.invalidateQueries({ queryKey: queryKeys.items('picker') });
    queryClient.invalidateQueries({ queryKey: queryKeys.categories });
    queryClient.invalidateQueries({ queryKey: queryKeys.suppliers('summary') });
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
  };

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isRestockModalOpen, setIsRestockModalOpen] = useState(false);
  const [itemToEdit, setItemToEdit] = useState<Item | null>(null);
  const [itemToDelete, setItemToDelete] = useState<Item | null>(null);
  const [itemToRestock, setItemToRestock] = useState<Item | null>(null);
  const [paymentContext, setPaymentContext] = useState<PaymentContext | null>(null);
  const [restockForm, setRestockForm] = useState({
    quantity: 1,
    costPrice: 0,
    sellingPrice: 0,
    supplierId: '',
    mode: 'existing' as 'existing' | 'new',
    newItemName: '',
  });

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    categoryId: '',
    newCategoryName: '',
    supplierId: '',
    newSupplierName: '',
    unit: 'pcs',
    quantity: 1,
    sellingPrice: 0,
    costPrice: 0,
    minThreshold: 5,
    location: ''
  });

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = categoryFilter === 'ALL' || item.categoryId === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [items, search, categoryFilter]);

  const closeModals = () => {
    setIsAddModalOpen(false);
    setIsEditModalOpen(false);
    setIsDeleteModalOpen(false);
    setIsRestockModalOpen(false);
    setItemToEdit(null);
    setItemToDelete(null);
    setItemToRestock(null);
    setRestockForm({
      quantity: 1,
      costPrice: 0,
      sellingPrice: 0,
      supplierId: '',
      mode: 'existing',
      newItemName: '',
    });
  };

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const { run: submitForm, loading: savingItem } = useAsyncAction(async (e: React.FormEvent, isEdit: boolean) => {
    e.preventDefault();
    let finalCategoryId = formData.categoryId;
    let finalSupplierId = formData.supplierId || null;

    if (formData.categoryId === 'NEW') {
      try {
        const res = await fetch('/api/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: formData.newCategoryName })
        });
        if (res.ok) {
          const newCat = await res.json();
          finalCategoryId = newCat.id;
          queryClient.invalidateQueries({ queryKey: queryKeys.categories });
        } else {
          alert('Failed to create category');
          return;
        }
      } catch (err) {
        alert('Error creating category');
        return;
      }
    }

    if (formData.supplierId === 'NEW') {
      try {
        const res = await fetch('/api/suppliers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: formData.newSupplierName })
        });
        if (res.ok) {
          const newSupplier = await res.json();
          finalSupplierId = newSupplier.id;
          queryClient.invalidateQueries({ queryKey: queryKeys.suppliers('summary') });
          queryClient.invalidateQueries({ queryKey: queryKeys.suppliers('full') });
        } else {
          alert('Failed to create supplier');
          return;
        }
      } catch (err) {
        alert('Error creating supplier');
        return;
      }
    }

    const payload = {
      name: formData.name,
      categoryId: finalCategoryId,
      supplierId: finalSupplierId,
      unit: formData.unit,
      quantity: Number(formData.quantity),
      sellingPrice: Number(formData.sellingPrice),
      costPrice: Number(formData.costPrice),
      minThreshold: Number(formData.minThreshold),
      location: formData.location
    };

    const url = isEdit && itemToEdit ? `/api/items/${itemToEdit.id}` : '/api/items';
    const method = isEdit ? 'PATCH' : 'POST';
    const isNewItem = isAddModalOpen && !isEdit;

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const savedItem = await res.json();
        refreshInventoryData();
        setIsAddModalOpen(false);
        setIsEditModalOpen(false);
        setItemToEdit(null);

        const qty = Number(formData.quantity);
        const goodsCost = qty * Number(formData.costPrice);
        if (isNewItem && isOwner && finalSupplierId && qty > 0) {
          const supplierName =
            suppliers.find(s => s.id === finalSupplierId)?.name ||
            formData.newSupplierName ||
            'Supplier';
          setPaymentContext({
            supplierId: finalSupplierId,
            supplierName,
            goodsCost,
            context: 'stock_in',
            referenceLabel: `New item: ${savedItem.name} (${qty} ${formData.unit})`,
          });
        } else {
          closeModals();
        }
      } else {
        alert('Failed to save item');
      }
    } catch (err) {
      alert('Error saving item');
    }
  });

  const { run: handleDelete, loading: deletingItem } = useAsyncAction(async () => {
    if (!itemToDelete) return;
    try {
      const res = await fetch(`/api/items/${itemToDelete.id}`, { method: 'DELETE' });
      if (res.ok) {
        refreshInventoryData();
        closeModals();
      } else {
        alert('Failed to delete item');
      }
    } catch (err) {
      alert('Error deleting item');
    }
  });

  const openAddModal = () => {
    setFormData({
      name: '', categoryId: categories[0]?.id || '', newCategoryName: '',
      supplierId: suppliers[0]?.id || '', newSupplierName: '', unit: 'pcs',
      quantity: 1, sellingPrice: 0, costPrice: 0, minThreshold: 5, location: ''
    });
    setIsAddModalOpen(true);
  };

  const openEditModal = (item: Item) => {
    setItemToEdit(item);
    setFormData({
      name: item.name, categoryId: item.categoryId, newCategoryName: '',
      supplierId: item.supplierId || '', newSupplierName: '', unit: item.unit,
      quantity: item.quantity, sellingPrice: item.sellingPrice, costPrice: item.costPrice,
      minThreshold: item.minThreshold, location: item.location || ''
    });
    setIsEditModalOpen(true);
  };

  const handleRestockFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setRestockForm(prev => ({ ...prev, [name]: value }));
  };

  const openRestockModal = (item: Item) => {
    const suggestedQty = Math.max(item.minThreshold - item.quantity, 1);
    setItemToRestock(item);
    setRestockForm({
      quantity: suggestedQty,
      costPrice: item.costPrice,
      sellingPrice: item.sellingPrice,
      supplierId: suppliers[0]?.id || '',
      mode: 'existing',
      newItemName: item.name,
    });
    setIsRestockModalOpen(true);
  };

  const recordStockIn = async (itemId: string, itemName: string) => {
    const referenceNumber = `RESTOCK-${Date.now()}`;
    const payload = {
      referenceNumber,
      supplierId: restockForm.supplierId,
      receivedDate: new Date().toISOString(),
      notes: restockForm.mode === 'new'
        ? `New item batch: ${itemName}`
        : `Restock for ${itemName}`,
      items: [{
        itemId,
        quantity: Number(restockForm.quantity),
        unitCost: Number(restockForm.costPrice),
      }],
    };

    const res = await fetch('/api/stock-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error('Failed to record stock-in');
    return { referenceNumber, goodsCost: Number(restockForm.quantity) * Number(restockForm.costPrice) };
  };

  const { run: handleRestock, loading: restockSubmitting } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemToRestock || restockForm.quantity <= 0) return;
    if (!restockForm.supplierId) {
      alert('Please select a supplier.');
      return;
    }
    if (suppliers.length === 0) {
      alert('No suppliers available. Add a supplier first.');
      return;
    }
    if (restockForm.mode === 'new' && !restockForm.newItemName.trim()) {
      alert('Please enter a name for the new item.');
      return;
    }

    try {
      let itemName = itemToRestock.name;
      let stockResult: { referenceNumber: string; goodsCost: number } | undefined;

      if (restockForm.mode === 'new') {
        const createRes = await fetch('/api/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: restockForm.newItemName.trim(),
            categoryId: itemToRestock.categoryId,
            unit: itemToRestock.unit,
            quantity: 0,
            costPrice: Number(restockForm.costPrice),
            sellingPrice: Number(restockForm.sellingPrice),
            minThreshold: itemToRestock.minThreshold,
            location: itemToRestock.location || '',
          }),
        });

        if (!createRes.ok) {
          alert('Failed to create new item');
          return;
        }

        const newItem = await createRes.json();
        itemName = newItem.name;
        stockResult = await recordStockIn(newItem.id, newItem.name);
      } else {
        stockResult = await recordStockIn(itemToRestock.id, itemToRestock.name);

        const pricesChanged =
          restockForm.costPrice !== itemToRestock.costPrice ||
          restockForm.sellingPrice !== itemToRestock.sellingPrice;

        if (isOwner && pricesChanged) {
          const patchRes = await fetch(`/api/items/${itemToRestock.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              costPrice: Number(restockForm.costPrice),
              sellingPrice: Number(restockForm.sellingPrice),
            }),
          });

          if (!patchRes.ok) {
            alert('Stock added but failed to update prices');
            refreshInventoryData();
            closeModals();
            return;
          }
        }
      }

      refreshInventoryData();
      setIsRestockModalOpen(false);
      setItemToRestock(null);

      const supplier = suppliers.find(s => s.id === restockForm.supplierId);
      if (isOwner && stockResult && restockForm.supplierId) {
        setPaymentContext({
          supplierId: restockForm.supplierId,
          supplierName: supplier?.name || 'Supplier',
          goodsCost: stockResult.goodsCost,
          context: 'stock_in',
          referenceLabel: `Stock-in ${stockResult.referenceNumber} · ${itemName}`,
        });
      } else {
        closeModals();
      }
    } catch {
      alert('Error restocking item');
    }
  });

  const renderBadge = (qty: number, threshold: number, unit: string) => {
    if (qty === 0) {
      return <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-100 text-red-700 rounded-full text-xs font-semibold whitespace-nowrap">Out of Stock · 0 {unit}</span>;
    }
    if (qty <= threshold) {
      return <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-100 text-amber-700 rounded-full text-xs font-semibold whitespace-nowrap">Low Stock · {qty} {unit}</span>;
    }
    return <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-semibold whitespace-nowrap">In Stock · {qty} {unit}</span>;
  };

  return (
    <AppShell>
      <div className="space-y-5">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Inventory Catalog</h1>
            <p className="text-sm text-slate-500 mt-0.5">Manage your product catalogue and stock levels</p>
          </div>
          {isOwner && (
            <button onClick={openAddModal} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-sm shrink-0">
              <Plus size={16} /> Add New Item
            </button>
          )}
        </div>

        {/* Search & Filter bar */}
        <div className="bg-white p-3 sm:p-4 rounded-2xl shadow-sm flex flex-col sm:flex-row gap-3 border border-gray-100">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search items..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm font-semibold text-slate-900"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm font-semibold text-slate-900 bg-white sm:min-w-[180px]"
          >
            <option value="ALL">All Categories</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto -webkit-overflow-scrolling-touch">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-slate-50 text-xs uppercase font-bold text-slate-500 border-b border-gray-100">
                <tr>
                  <th className="px-3 py-3.5 w-12"></th>
                  <th className="px-5 py-3.5">Item Name</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Selling Price</th>
                  {isOwner && <th className="px-5 py-3.5">Cost Price</th>}
                  <th className="px-5 py-3.5">Category</th>
                  {isOwner && <th className="px-5 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-3 py-4"><div className="h-8 bg-gray-200 rounded-lg w-8"></div></td>
                      <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-32"></div></td>
                      <td className="px-5 py-4"><div className="h-6 bg-gray-200 rounded-full w-28"></div></td>
                      <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-20"></div></td>
                      {isOwner && <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-20"></div></td>}
                      <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                      {isOwner && <td className="px-5 py-4"></td>}
                    </tr>
                  ))
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={isOwner ? 7 : 5} className="px-6 py-12 text-center text-gray-400 text-sm">
                      No items found.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map(item => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3 py-4">
                        <button
                          onClick={() => openRestockModal(item)}
                          title="Quick restock"
                          className="inline-flex items-center justify-center p-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                        >
                          <PackagePlus size={16} />
                        </button>
                      </td>
                      <td className="px-5 py-4 font-semibold text-slate-900 max-w-[200px] truncate">{item.name}</td>
                      <td className="px-5 py-4">{renderBadge(item.quantity, item.minThreshold, item.unit)}</td>
                      <td className="px-5 py-4 font-semibold text-slate-900 font-mono">{formatGHC(item.sellingPrice)}</td>
                      {isOwner && <td className="px-5 py-4 text-slate-500 font-mono">{formatGHC(item.costPrice)}</td>}
                      <td className="px-5 py-4 font-medium text-slate-600">{categories.find(c => c.id === item.categoryId)?.name || 'Unknown'}</td>
                      {isOwner && (
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-1">
                            <button onClick={() => openEditModal(item)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                              <Edit2 size={15} />
                            </button>
                            <button onClick={() => { setItemToDelete(item); setIsDeleteModalOpen(true); }} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile panels — 2 rows per item, no category */}
          <div className="md:hidden divide-y divide-gray-100">
            {loading ? (
              [...Array(5)].map((_, i) => (
                <div key={i} className="px-4 py-3.5 space-y-2.5 animate-pulse">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 bg-gray-200 rounded-lg shrink-0"></div>
                    <div className="h-4 bg-gray-200 rounded flex-1"></div>
                  </div>
                  <div className="flex items-center justify-between pl-10">
                    <div className="h-6 bg-gray-200 rounded-full w-24"></div>
                    <div className="h-4 bg-gray-200 rounded w-20"></div>
                  </div>
                </div>
              ))
            ) : filteredItems.length === 0 ? (
              <div className="px-4 py-12 text-center text-gray-400 text-sm">No items found.</div>
            ) : (
              filteredItems.map(item => (
                <div key={item.id} className="px-4 py-3.5 hover:bg-slate-50/70 transition-colors">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      onClick={() => openRestockModal(item)}
                      title="Quick restock"
                      className="inline-flex items-center justify-center p-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors shrink-0"
                    >
                      <PackagePlus size={16} />
                    </button>
                    <p className="flex-1 min-w-0 font-semibold text-slate-900 truncate">{item.name}</p>
                    {isOwner && (
                      <div className="flex gap-0.5 shrink-0">
                        <button onClick={() => openEditModal(item)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                          <Edit2 size={15} />
                        </button>
                        <button onClick={() => { setItemToDelete(item); setIsDeleteModalOpen(true); }} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-2 pl-10">
                    <div className="min-w-0">{renderBadge(item.quantity, item.minThreshold, item.unit)}</div>
                    <div className="flex items-center gap-3 shrink-0 text-right">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none">Sell</p>
                        <p className="text-sm font-semibold text-slate-900 font-mono mt-0.5">{formatGHC(item.sellingPrice)}</p>
                      </div>
                      {isOwner && (
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none">Cost</p>
                          <p className="text-sm text-slate-500 font-mono mt-0.5">{formatGHC(item.costPrice)}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Modal Form */}
        {(isAddModalOpen || isEditModalOpen) && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-100">
              <div className="flex justify-between items-center p-6 border-b border-gray-100 bg-slate-50/50">
                <h2 className="text-xl font-bold text-slate-900">{isAddModalOpen ? 'Add New Item' : 'Edit Item'}</h2>
                <button onClick={closeModals} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100"><X size={20} /></button>
              </div>
              <form onSubmit={e => submitForm(e, isEditModalOpen)} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Item Name</label>
                  <input required name="name" value={formData.name} onChange={handleFormChange} placeholder="e.g. PVC Conduit Pipe 20mm" className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Category</label>
                  <select required name="categoryId" value={formData.categoryId} onChange={handleFormChange} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all">
                    <option value="" disabled>Select category...</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    <option value="NEW">+ Create New Category</option>
                  </select>
                </div>
                {formData.categoryId === 'NEW' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">New Category Name</label>
                    <input required name="newCategoryName" value={formData.newCategoryName} onChange={handleFormChange} placeholder="e.g. Electrical Fittings" className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all" />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Supplier</label>
                  <div className="flex gap-2">
                    <select
                      name="supplierId"
                      value={formData.supplierId}
                      onChange={handleFormChange}
                      className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all"
                    >
                      <option value="">No supplier</option>
                      {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                      <option value="NEW">+ Create New Supplier</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, supplierId: 'NEW' }))}
                      title="Add new supplier"
                      className="shrink-0 inline-flex items-center justify-center px-3 py-2.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-xl transition-colors"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </div>
                {formData.supplierId === 'NEW' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">New Supplier Name</label>
                    <input required name="newSupplierName" value={formData.newSupplierName} onChange={handleFormChange} placeholder="e.g. Apex Hardware Wholesale" className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all" />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Unit</label>
                    <select required name="unit" value={formData.unit} onChange={handleFormChange} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all">
                      {['pcs', 'box', 'tube', 'pair', 'roll', 'length', 'kg', 'litre', 'set'].map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Initial Quantity</label>
                    <NumberInput integer min={0} required value={formData.quantity} onChange={v => setFormData(prev => ({ ...prev, quantity: v }))} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Selling Price (GH₵)</label>
                    <NumberInput step={0.01} min={0} required value={formData.sellingPrice} onChange={v => setFormData(prev => ({ ...prev, sellingPrice: v }))} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all font-mono" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Cost Price (GH₵)</label>
                    <NumberInput step={0.01} min={0} required value={formData.costPrice} onChange={v => setFormData(prev => ({ ...prev, costPrice: v }))} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all font-mono" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Reorder Alert Level (Low Stock Threshold)</label>
                  <NumberInput integer min={0} required value={formData.minThreshold} onChange={v => setFormData(prev => ({ ...prev, minThreshold: v }))} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all" />
                </div>
                <div className="pt-4 border-t border-gray-100 flex justify-end gap-3">
                  <button type="button" onClick={closeModals} className="px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors">Cancel</button>
                  <ActionButton type="submit" loading={savingItem} loadingText="Saving..." className="px-5 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all shadow-md shadow-blue-600/20 disabled:opacity-60">
                    {isAddModalOpen ? 'Create Item' : 'Save Changes'}
                  </ActionButton>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Restock Modal */}
        {isRestockModalOpen && itemToRestock && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl border border-gray-100">
              <div className="flex justify-between items-center p-5 border-b border-gray-100 bg-slate-50/50">
                <h3 className="text-lg font-bold text-slate-900">Quick Restock</h3>
                <button onClick={closeModals} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100"><X size={20} /></button>
              </div>
              <form onSubmit={handleRestock} className="p-5 space-y-4">
                <p className="text-sm text-slate-600">
                  {restockForm.mode === 'existing' ? (
                    <>Add stock for <span className="font-semibold text-slate-900">{itemToRestock.name}</span> (currently {itemToRestock.quantity} {itemToRestock.unit})</>
                  ) : (
                    <>Create a new catalog entry based on <span className="font-semibold text-slate-900">{itemToRestock.name}</span></>
                  )}
                </p>

                <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-4">
                  <label className="block text-xs font-bold text-emerald-800 uppercase tracking-wider mb-2 text-center">Quantity to add</label>
                  <NumberInput
                    integer
                    min={1}
                    required
                    value={restockForm.quantity}
                    onChange={v => setRestockForm(prev => ({ ...prev, quantity: v }))}
                    className="w-full px-4 py-4 bg-white border-2 border-emerald-300 rounded-xl text-4xl font-bold text-center text-slate-900 focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-600 outline-none transition-all font-mono"
                  />
                  <p className="text-xs text-emerald-700 text-center mt-2 font-medium">{itemToRestock.unit}</p>
                </div>

                <div className="flex rounded-xl border border-slate-200 p-1 bg-slate-50">
                  <button
                    type="button"
                    onClick={() => setRestockForm(prev => ({ ...prev, mode: 'existing' }))}
                    className={`flex-1 px-3 py-2 text-xs font-bold rounded-lg transition-colors ${restockForm.mode === 'existing' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Update Existing
                  </button>
                  <button
                    type="button"
                    onClick={() => setRestockForm(prev => ({ ...prev, mode: 'new', newItemName: prev.newItemName || itemToRestock.name }))}
                    className={`flex-1 px-3 py-2 text-xs font-bold rounded-lg transition-colors ${restockForm.mode === 'new' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Record as New Item
                  </button>
                </div>

                {restockForm.mode === 'new' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">New Item Name</label>
                    <input
                      type="text"
                      required
                      name="newItemName"
                      value={restockForm.newItemName}
                      onChange={handleRestockFormChange}
                      placeholder="e.g. PVC Conduit Pipe 20mm (Batch B)"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Supplier</label>
                  <select
                    required
                    name="supplierId"
                    value={restockForm.supplierId}
                    onChange={handleRestockFormChange}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 outline-none transition-all"
                  >
                    <option value="" disabled>Select supplier...</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Cost Price (GH₵)</label>
                    <NumberInput step={0.01} min={0} required value={restockForm.costPrice} onChange={v => setRestockForm(prev => ({ ...prev, costPrice: v }))} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 outline-none transition-all font-mono" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Selling Price (GH₵)</label>
                    <NumberInput step={0.01} min={0} required value={restockForm.sellingPrice} onChange={v => setRestockForm(prev => ({ ...prev, sellingPrice: v }))} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 outline-none transition-all font-mono" />
                  </div>
                </div>

                {restockForm.mode === 'existing' && !isOwner && (
                  <p className="text-xs text-slate-500">Price changes on existing items can only be saved by the owner.</p>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={closeModals} className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors">Cancel</button>
                  <ActionButton
                    type="submit"
                    loading={restockSubmitting}
                    loadingText="Saving..."
                    disabled={restockSubmitting}
                    className={`px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60 rounded-xl transition-all shadow-md ${restockForm.mode === 'new' ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/20' : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'}`}
                  >
                    {restockForm.mode === 'new' ? 'Create & Restock' : 'Restock'}
                  </ActionButton>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Modal */}
        {isDeleteModalOpen && itemToDelete && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl p-6 text-center">
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
                <Trash2 size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">Delete Item</h3>
              <p className="text-sm text-gray-500 mb-6">Are you sure you want to delete {itemToDelete.name}? This cannot be undone.</p>
              <div className="flex justify-center gap-3">
                <button onClick={closeModals} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                <ActionButton onClick={handleDelete} loading={deletingItem} loadingText="Deleting..." className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-60">Delete</ActionButton>
              </div>
            </div>
          </div>
        )}
      </div>

      <PaymentModal
        open={!!paymentContext}
        payment={paymentContext}
        onClose={() => { setPaymentContext(null); refreshInventoryData(); }}
        onComplete={() => { setPaymentContext(null); refreshInventoryData(); }}
      />
    </AppShell>
  );
}
