'use client';

import React, { useState, useEffect, useMemo } from 'react';
import AppShell from '@/components/AppShell';
import { useSession } from 'next-auth/react';
import { Search, Plus, Edit2, Trash2, X } from 'lucide-react';

type Category = {
  id: string;
  name: string;
};

type Item = {
  id: string;
  name: string;
  categoryId: string;
  category?: Category;
  unit: string;
  quantity: number;
  sellingPrice: number;
  costPrice: number;
  minThreshold: number;
  location?: string;
};

const formatGHC = (amount: number) => `GH₵ ${amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function InventoryPage() {
  const { data: session } = useSession();
  const isOwner = session?.user?.role === 'OWNER';

  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToEdit, setItemToEdit] = useState<Item | null>(null);
  const [itemToDelete, setItemToDelete] = useState<Item | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    categoryId: '',
    newCategoryName: '',
    unit: 'pcs',
    quantity: 1,
    sellingPrice: 0,
    costPrice: 0,
    minThreshold: 5,
    location: ''
  });

  const fetchItems = async () => {
    try {
      const res = await fetch('/api/items');
      if (res.ok) {
        const data = await res.json();
        setItems(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/categories');
      if (res.ok) {
        const data = await res.json();
        setCategories(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    Promise.all([fetchItems(), fetchCategories()]).then(() => setLoading(false));
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = categoryFilter === 'ALL' || item.categoryId === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [items, search, categoryFilter]);

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: ['quantity', 'sellingPrice', 'costPrice', 'minThreshold'].includes(name) ? Number(value) : value
    }));
  };

  const submitForm = async (e: React.FormEvent, isEdit: boolean) => {
    e.preventDefault();
    let finalCategoryId = formData.categoryId;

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
          await fetchCategories();
        } else {
          alert('Failed to create category');
          return;
        }
      } catch (err) {
        alert('Error creating category');
        return;
      }
    }

    const payload = {
      name: formData.name,
      categoryId: finalCategoryId,
      unit: formData.unit,
      quantity: Number(formData.quantity),
      sellingPrice: Number(formData.sellingPrice),
      costPrice: Number(formData.costPrice),
      minThreshold: Number(formData.minThreshold),
      location: formData.location
    };

    const url = isEdit && itemToEdit ? `/api/items/${itemToEdit.id}` : '/api/items';
    const method = isEdit ? 'PATCH' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        await fetchItems();
        closeModals();
      } else {
        alert('Failed to save item');
      }
    } catch (err) {
      alert('Error saving item');
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      const res = await fetch(`/api/items/${itemToDelete.id}`, { method: 'DELETE' });
      if (res.ok) {
        await fetchItems();
        closeModals();
      } else {
        alert('Failed to delete item');
      }
    } catch (err) {
      alert('Error deleting item');
    }
  };

  const openAddModal = () => {
    setFormData({
      name: '', categoryId: categories[0]?.id || '', newCategoryName: '', unit: 'pcs',
      quantity: 1, sellingPrice: 0, costPrice: 0, minThreshold: 5, location: ''
    });
    setIsAddModalOpen(true);
  };

  const openEditModal = (item: Item) => {
    setItemToEdit(item);
    setFormData({
      name: item.name, categoryId: item.categoryId, newCategoryName: '', unit: item.unit,
      quantity: item.quantity, sellingPrice: item.sellingPrice, costPrice: item.costPrice,
      minThreshold: item.minThreshold, location: item.location || ''
    });
    setIsEditModalOpen(true);
  };

  const closeModals = () => {
    setIsAddModalOpen(false);
    setIsEditModalOpen(false);
    setIsDeleteModalOpen(false);
    setItemToEdit(null);
    setItemToDelete(null);
  };

  const renderBadge = (qty: number, threshold: number, unit: string) => {
    if (qty === 0) {
      return <span className="px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-medium">Out of Stock — 0 {unit}</span>;
    }
    if (qty <= threshold) {
      return <span className="px-2 py-1 bg-amber-100 text-amber-700 rounded-full text-xs font-medium">Low Stock — {qty} {unit}</span>;
    }
    return <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">In Stock — {qty} {unit}</span>;
  };

  return (
    <AppShell>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Inventory Catalog</h1>
          {isOwner && (
            <button onClick={openAddModal} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
              <Plus size={16} /> Add New Item
            </button>
          )}
        </div>

        <div className="bg-white p-4 rounded-2xl shadow-sm mb-6 flex flex-col sm:flex-row gap-4 border border-gray-100">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              type="text"
              placeholder="Search items..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="px-4 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm min-w-[200px]"
          >
            <option value="ALL">All Categories</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-600">
              <thead className="bg-gray-50 text-xs uppercase font-medium text-gray-500 border-b border-gray-100">
                <tr>
                  <th className="px-6 py-4">Item Name</th>
                  <th className="px-6 py-4">Category</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Selling Price</th>
                  {isOwner && <th className="px-6 py-4">Cost Price</th>}
                  <th className="px-6 py-4">Location</th>
                  {isOwner && <th className="px-6 py-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-3/4"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-1/2"></div></td>
                      <td className="px-6 py-4"><div className="h-6 bg-gray-200 rounded-full w-24"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-16"></div></td>
                      {isOwner && <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-16"></div></td>}
                      <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-1/2"></div></td>
                      {isOwner && <td className="px-6 py-4"></td>}
                    </tr>
                  ))
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={isOwner ? 7 : 5} className="px-6 py-12 text-center text-gray-500">
                      No items found.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map(item => (
                    <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-medium text-gray-800">{item.name}</td>
                      <td className="px-6 py-4">{categories.find(c => c.id === item.categoryId)?.name || 'Unknown'}</td>
                      <td className="px-6 py-4">{renderBadge(item.quantity, item.minThreshold, item.unit)}</td>
                      <td className="px-6 py-4">{formatGHC(item.sellingPrice)}</td>
                      {isOwner && <td className="px-6 py-4">{formatGHC(item.costPrice)}</td>}
                      <td className="px-6 py-4">{item.location || '-'}</td>
                      {isOwner && (
                        <td className="px-6 py-4">
                          <div className="flex justify-end gap-2">
                            <button onClick={() => openEditModal(item)} className="p-1 text-gray-400 hover:text-blue-600 transition-colors">
                              <Edit2 size={16} />
                            </button>
                            <button onClick={() => { setItemToDelete(item); setIsDeleteModalOpen(true); }} className="p-1 text-gray-400 hover:text-red-600 transition-colors">
                              <Trash2 size={16} />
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
        </div>

        {/* Modal Form */}
        {(isAddModalOpen || isEditModalOpen) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
              <div className="flex justify-between items-center p-6 border-b border-gray-100">
                <h2 className="text-xl font-semibold text-gray-800">{isAddModalOpen ? 'Add New Item' : 'Edit Item'}</h2>
                <button onClick={closeModals} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
              </div>
              <form onSubmit={e => submitForm(e, isEditModalOpen)} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Item Name</label>
                  <input required name="name" value={formData.name} onChange={handleFormChange} className="w-full px-3 py-2 border rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                  <select required name="categoryId" value={formData.categoryId} onChange={handleFormChange} className="w-full px-3 py-2 border rounded-lg text-sm">
                    <option value="" disabled>Select category...</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    <option value="NEW">+ Create New Category</option>
                  </select>
                </div>
                {formData.categoryId === 'NEW' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">New Category Name</label>
                    <input required name="newCategoryName" value={formData.newCategoryName} onChange={handleFormChange} className="w-full px-3 py-2 border rounded-lg text-sm" />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Unit</label>
                    <select required name="unit" value={formData.unit} onChange={handleFormChange} className="w-full px-3 py-2 border rounded-lg text-sm">
                      {['pcs', 'box', 'tube', 'pair', 'roll', 'length', 'kg', 'litre', 'set'].map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Initial Quantity</label>
                    <input type="number" min="0" required name="quantity" value={formData.quantity} onChange={handleFormChange} className="w-full px-3 py-2 border rounded-lg text-sm" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Selling Price (GH₵)</label>
                    <input type="number" step="0.01" min="0" required name="sellingPrice" value={formData.sellingPrice} onChange={handleFormChange} className="w-full px-3 py-2 border rounded-lg text-sm" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Cost Price (GH₵)</label>
                    <input type="number" step="0.01" min="0" required name="costPrice" value={formData.costPrice} onChange={handleFormChange} className="w-full px-3 py-2 border rounded-lg text-sm" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Reorder Alert Level</label>
                    <input type="number" min="0" required name="minThreshold" value={formData.minThreshold} onChange={handleFormChange} className="w-full px-3 py-2 border rounded-lg text-sm" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Shelf Location</label>
                    <input name="location" value={formData.location} onChange={handleFormChange} className="w-full px-3 py-2 border rounded-lg text-sm" />
                  </div>
                </div>
                <div className="pt-4 border-t border-gray-100 flex justify-end gap-3">
                  <button type="button" onClick={closeModals} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                  <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors">
                    {isAddModalOpen ? 'Create Item' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Modal */}
        {isDeleteModalOpen && itemToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl p-6 text-center">
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
                <Trash2 size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">Delete Item</h3>
              <p className="text-sm text-gray-500 mb-6">Are you sure you want to delete {itemToDelete.name}? This cannot be undone.</p>
              <div className="flex justify-center gap-3">
                <button onClick={closeModals} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                <button onClick={handleDelete} className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors">Delete</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
