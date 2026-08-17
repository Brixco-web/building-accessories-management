'use client';

import React, { useState } from 'react';
import AppShell from '@/components/AppShell';
import NumberInput from '@/components/NumberInput';
import PaymentModal, { PaymentContext } from '@/components/PaymentModal';
import ActionButton from '@/components/ActionButton';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { useSession } from 'next-auth/react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchJson, normalizePaginated, PaginatedResponse } from '@/lib/api/client';
import { queryKeys, staleTimes } from '@/lib/api/query-keys';
import { Plus, Trash2, X, PlusCircle, PackageCheck } from 'lucide-react';

const formatGHC = (amount: number | undefined | null) =>
  `GH₵ ${(amount ?? 0).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type OrderItem = {
  id: string;
  itemId: string;
  quantityOrdered: number;
  quantityReceived: number;
  unitCost: number;
  item: { name: string; unit: string; sellingPrice: number; costPrice: number };
};

type Order = {
  id: string;
  orderNumber: string;
  supplierId: string;
  supplier: { name: string };
  orderDate: string;
  expectedDate?: string | null;
  status: 'PENDING' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'CANCELLED';
  totalCost: number;
  items: OrderItem[];
};

type Item = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  costPrice: number;
};

type Supplier = {
  id: string;
  name: string;
};

const statusStyles: Record<Order['status'], string> = {
  PENDING: 'bg-amber-100 text-amber-700',
  PARTIALLY_RECEIVED: 'bg-blue-100 text-blue-700',
  RECEIVED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-slate-100 text-slate-500',
};

const statusLabels: Record<Order['status'], string> = {
  PENDING: 'Pending',
  PARTIALLY_RECEIVED: 'Partial',
  RECEIVED: 'Received',
  CANCELLED: 'Cancelled',
};

export default function OrdersPage() {
  const { data: session } = useSession();
  const isOwner = session?.user?.role === 'OWNER';
  const queryClient = useQueryClient();

  const { data: items = [] } = useQuery({
    queryKey: queryKeys.items('picker'),
    queryFn: () => fetchJson<Item[]>('/api/items?mode=picker'),
    staleTime: staleTimes.itemsPicker,
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: queryKeys.suppliers('summary'),
    queryFn: () => fetchJson<Supplier[]>('/api/suppliers?mode=summary'),
    staleTime: staleTimes.suppliersSummary,
  });

  const {
    data: orderPages,
    isLoading: ordersLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: queryKeys.orders,
    queryFn: async ({ pageParam }) => {
      const url = pageParam ? `/api/orders?cursor=${pageParam}` : '/api/orders';
      const payload = await fetchJson<PaginatedResponse<Order> | Order[]>(url);
      return normalizePaginated(payload);
    },
    initialPageParam: null as string | null,
    getNextPageParam: lastPage => (lastPage.hasMore ? lastPage.nextCursor ?? undefined : undefined),
    staleTime: staleTimes.default,
  });

  const orders = orderPages?.pages.flatMap(page => page.data) ?? [];
  const loading = ordersLoading;

  const refreshOrdersData = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.orders });
    queryClient.invalidateQueries({ queryKey: queryKeys.items('picker') });
    queryClient.invalidateQueries({ queryKey: queryKeys.suppliers('summary') });
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
  };

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReceiveModalOpen, setIsReceiveModalOpen] = useState(false);
  const [orderToReceive, setOrderToReceive] = useState<Order | null>(null);

  const [formData, setFormData] = useState({
    orderNumber: '',
    supplierId: '',
    newSupplierName: '',
    orderDate: new Date().toISOString().split('T')[0],
    expectedDate: '',
    notes: '',
  });

  const [lineItems, setLineItems] = useState([{ itemId: '', quantity: 1, unitCost: 0 }]);
  const [receiveLines, setReceiveLines] = useState<{ itemId: string; quantity: number; max: number; name: string; unit: string; sellingPrice: number; unitCost: number }[]>([]);
  const [receiveForm, setReceiveForm] = useState({
    referenceNumber: '',
    receivedDate: new Date().toISOString().split('T')[0],
    notes: '',
  });
  const [paymentContext, setPaymentContext] = useState<PaymentContext | null>(null);

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const updateLineItem = (index: number, field: string, value: string | number) => {
    const newLines = [...lineItems];
    newLines[index] = { ...newLines[index], [field]: value };
    if (field === 'itemId') {
      const item = items.find(i => i.id === value);
      if (item) newLines[index].unitCost = item.costPrice;
    }
    setLineItems(newLines);
  };

  const addLineItem = () => setLineItems([...lineItems, { itemId: '', quantity: 1, unitCost: 0 }]);
  const removeLineItem = (index: number) => setLineItems(lineItems.filter((_, i) => i !== index));
  const grandTotal = lineItems.reduce((acc, line) => acc + line.quantity * line.unitCost, 0);

  const openPaymentModal = (ctx: PaymentContext) => {
    if (isOwner) setPaymentContext(ctx);
    else refreshOrdersData();
  };

  const { run: submitOrder, loading: submittingOrder } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    if (lineItems.length === 0) return alert('At least one item required');
    if (lineItems.some(l => !l.itemId || l.quantity <= 0 || l.unitCost < 0)) return alert('Invalid line item data');

    let finalSupplierId = formData.supplierId;
    let supplierName = suppliers.find(s => s.id === finalSupplierId)?.name || '';

    if (formData.supplierId === 'NEW') {
      if (!formData.newSupplierName.trim()) {
        alert('Please enter a supplier name');
        return;
      }
      try {
        const sRes = await fetch('/api/suppliers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: formData.newSupplierName.trim() }),
        });
        if (!sRes.ok) {
          alert('Failed to create supplier');
          return;
        }
        const newSupplier = await sRes.json();
        finalSupplierId = newSupplier.id;
        supplierName = newSupplier.name;
        queryClient.invalidateQueries({ queryKey: queryKeys.suppliers('summary') });
        queryClient.invalidateQueries({ queryKey: queryKeys.suppliers('full') });
      } catch {
        alert('Error creating supplier');
        return;
      }
    }

    if (!finalSupplierId || finalSupplierId === 'NEW') {
      alert('Please select a supplier');
      return;
    }

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: formData.orderNumber,
          supplierId: finalSupplierId,
          orderDate: new Date(formData.orderDate).toISOString(),
          expectedDate: formData.expectedDate ? new Date(formData.expectedDate).toISOString() : undefined,
          notes: formData.notes,
          items: lineItems.map(l => ({
            itemId: l.itemId,
            quantity: Number(l.quantity),
            unitCost: Number(l.unitCost),
          })),
        }),
      });

      if (res.ok) {
        const order = await res.json();
        setIsModalOpen(false);
        setFormData({
          orderNumber: '',
          supplierId: '',
          newSupplierName: '',
          orderDate: new Date().toISOString().split('T')[0],
          expectedDate: '',
          notes: '',
        });
        setLineItems([{ itemId: '', quantity: 1, unitCost: 0 }]);
        openPaymentModal({
          supplierId: order.supplierId || finalSupplierId,
          supplierName: order.supplier?.name || supplierName,
          goodsCost: order.totalCost,
          context: 'order',
          referenceLabel: `Order ${order.orderNumber}`,
        });
        if (!isOwner) refreshOrdersData();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Failed to place order');
      }
    } catch {
      alert('Error saving order');
    }
  });

  const { run: cancelOrder, loading: cancellingOrder } = useAsyncAction(async (id: string) => {
    if (!confirm('Cancel this order?')) return;
    try {
      const res = await fetch(`/api/orders/${id}`, { method: 'DELETE' });
      if (res.ok) refreshOrdersData();
      else alert('Failed to cancel order');
    } catch {
      alert('Error cancelling order');
    }
  });

  const openReceiveModal = (order: Order) => {
    const lines = order.items
      .map(line => ({
        itemId: line.itemId,
        quantity: line.quantityOrdered - line.quantityReceived,
        max: line.quantityOrdered - line.quantityReceived,
        name: line.item.name,
        unit: line.item.unit,
        sellingPrice: line.item.sellingPrice ?? 0,
        unitCost: line.unitCost,
      }))
      .filter(l => l.max > 0);

    if (lines.length === 0) return alert('Nothing left to receive on this order');

    setOrderToReceive(order);
    setReceiveLines(lines);
    setReceiveForm({
      referenceNumber: `RCV-${order.orderNumber}`,
      receivedDate: new Date().toISOString().split('T')[0],
      notes: '',
    });
    setIsReceiveModalOpen(true);
  };

  const { run: submitReceive, loading: receivingOrder } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderToReceive) return;

    const itemsToReceive = receiveLines.filter(l => l.quantity > 0);
    if (itemsToReceive.length === 0) return alert('Enter quantity to receive');

    try {
      const res = await fetch(`/api/orders/${orderToReceive.id}/receive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceNumber: receiveForm.referenceNumber,
          receivedDate: new Date(receiveForm.receivedDate).toISOString(),
          notes: receiveForm.notes,
          items: itemsToReceive.map(l => ({
            itemId: l.itemId,
            quantity: Number(l.quantity),
            ...(isOwner && { sellingPrice: Number(l.sellingPrice) }),
          })),
        }),
      });

      if (res.ok) {
        const stockIn = await res.json();
        const receivedCost = receiveLines.reduce((sum, line) => {
          const orderLine = orderToReceive.items.find(i => i.itemId === line.itemId);
          return sum + line.quantity * (orderLine?.unitCost ?? 0);
        }, 0);
        setIsReceiveModalOpen(false);
        openPaymentModal({
          supplierId: orderToReceive.supplierId || stockIn.supplierId,
          supplierName: orderToReceive.supplier.name,
          goodsCost: receivedCost,
          context: 'stock_in',
          referenceLabel: `Received ${receiveForm.referenceNumber} · Order ${orderToReceive.orderNumber}`,
        });
        setOrderToReceive(null);
        if (!isOwner) refreshOrdersData();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Failed to receive order');
      }
    } catch {
      alert('Error receiving order');
    }
  });

  const openModal = () => {
    setFormData({
      orderNumber: `PO-${Date.now()}`,
      supplierId: suppliers[0]?.id || '',
      newSupplierName: '',
      orderDate: new Date().toISOString().split('T')[0],
      expectedDate: '',
      notes: '',
    });
    setLineItems([{ itemId: '', quantity: 1, unitCost: 0 }]);
    setIsModalOpen(true);
  };

  const pendingCount = orders.filter(o => o.status === 'PENDING' || o.status === 'PARTIALLY_RECEIVED').length;
  const pendingValue = orders
    .filter(o => o.status === 'PENDING' || o.status === 'PARTIALLY_RECEIVED')
    .reduce((sum, o) => {
      const remaining = o.items.reduce(
        (s, l) => s + (l.quantityOrdered - l.quantityReceived) * l.unitCost,
        0
      );
      return sum + remaining;
    }, 0);

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Orders</h1>
            <p className="text-sm text-slate-500 mt-0.5">Track stock ordered from suppliers — not yet in inventory</p>
          </div>
          <button onClick={openModal} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-sm shrink-0">
            <Plus size={16} /> Place New Order
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Open Orders</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{pendingCount}</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Pending Order Value</p>
            <p className="text-2xl font-bold text-amber-600 font-mono mt-1">{formatGHC(pendingValue)}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-slate-50 text-xs uppercase font-bold text-slate-500 border-b border-gray-100">
                <tr>
                  <th className="px-5 py-3.5">Order No.</th>
                  <th className="px-5 py-3.5">Supplier</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Order Date</th>
                  <th className="px-5 py-3.5">Expected</th>
                  <th className="px-5 py-3.5">Lines</th>
                  <th className="px-5 py-3.5">Total</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  [...Array(3)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={8} className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-full"></div></td>
                    </tr>
                  ))
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-gray-400 text-sm">
                      No orders yet. Place an order to track incoming stock.
                    </td>
                  </tr>
                ) : (
                  orders.map(order => (
                    <tr key={order.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-4 font-semibold text-slate-900">{order.orderNumber}</td>
                      <td className="px-5 py-4 text-slate-600">{order.supplier?.name || 'Unknown'}</td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${statusStyles[order.status]}`}>
                          {statusLabels[order.status]}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-500">{new Date(order.orderDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                      <td className="px-5 py-4 text-slate-500">
                        {order.expectedDate
                          ? new Date(order.expectedDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
                          : '—'}
                      </td>
                      <td className="px-5 py-4 text-slate-600">{order.items.length}</td>
                      <td className="px-5 py-4 font-semibold text-slate-900 font-mono">{formatGHC(order.totalCost)}</td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          {(order.status === 'PENDING' || order.status === 'PARTIALLY_RECEIVED') && (
                            <button
                              onClick={() => openReceiveModal(order)}
                              title="Receive into stock"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                            >
                              <PackageCheck size={14} /> Receive
                            </button>
                          )}
                          {isOwner && order.status === 'PENDING' && (
                            <ActionButton
                              onClick={() => cancelOrder(order.id)}
                              loading={cancellingOrder}
                              disabled={cancellingOrder}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                            >
                              <Trash2 size={15} />
                            </ActionButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile panels */}
          <div className="md:hidden divide-y divide-gray-100">
            {loading ? (
              [...Array(3)].map((_, i) => (
                <div key={i} className="px-4 py-3.5 animate-pulse">
                  <div className="h-4 bg-gray-200 rounded w-2/3 mb-2"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                </div>
              ))
            ) : orders.length === 0 ? (
              <div className="px-4 py-12 text-center text-gray-400 text-sm">
                No orders yet. Place an order to track incoming stock.
              </div>
            ) : (
              orders.map(order => (
                <div key={order.id} className="px-4 py-3.5 hover:bg-slate-50/70 transition-colors">
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{order.orderNumber}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{order.supplier?.name || 'Unknown'}</p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      {(order.status === 'PENDING' || order.status === 'PARTIALLY_RECEIVED') && (
                        <button
                          onClick={() => openReceiveModal(order)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                        >
                          <PackageCheck size={14} /> Receive
                        </button>
                      )}
                      {isOwner && order.status === 'PENDING' && (
                        <ActionButton
                          onClick={() => cancelOrder(order.id)}
                          loading={cancellingOrder}
                          disabled={cancellingOrder}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                        >
                          <Trash2 size={15} />
                        </ActionButton>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${statusStyles[order.status]}`}>
                        {statusLabels[order.status]}
                      </span>
                      <span className="text-xs text-slate-500 truncate">
                        {new Date(order.orderDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                        {order.items.length > 0 ? ` · ${order.items.length} line${order.items.length !== 1 ? 's' : ''}` : ''}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 font-mono shrink-0">{formatGHC(order.totalCost)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {hasNextPage && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="px-5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-slate-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {isFetchingNextPage ? 'Loading…' : 'Load more orders'}
            </button>
          </div>
        )}

        {/* Place Order Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-xl">
              <div className="flex justify-between items-center p-6 border-b border-gray-100">
                <h2 className="text-xl font-semibold text-gray-800">Place New Order</h2>
                <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
              </div>
              <form onSubmit={submitOrder} className="p-6">
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Order Number</label>
                    <input required name="orderNumber" value={formData.orderNumber} onChange={handleFormChange} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Supplier</label>
                    <div className="flex gap-2">
                      <select
                        required={formData.supplierId !== 'NEW'}
                        name="supplierId"
                        value={formData.supplierId}
                        onChange={handleFormChange}
                        className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all"
                      >
                        <option value="" disabled>Select supplier...</option>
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
                    <div className="col-span-2">
                      <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">New Supplier Name</label>
                      <input
                        required
                        name="newSupplierName"
                        value={formData.newSupplierName}
                        onChange={handleFormChange}
                        placeholder="e.g. Apex Hardware Wholesale"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Order Date</label>
                    <input type="date" required name="orderDate" value={formData.orderDate} onChange={handleFormChange} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Expected Delivery</label>
                    <input type="date" name="expectedDate" value={formData.expectedDate} onChange={handleFormChange} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all" />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Notes (Optional)</label>
                    <textarea name="notes" value={formData.notes} onChange={handleFormChange} rows={2} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none transition-all resize-none" />
                  </div>
                </div>

                <div className="mb-4 flex items-center justify-between border-t border-slate-100 pt-4">
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Order Items</h3>
                  <button type="button" onClick={addLineItem} className="text-sm text-blue-700 hover:text-blue-800 flex items-center gap-1.5 font-bold bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-xl transition-colors">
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
                          {items.map(i => <option key={i.id} value={i.id}>{i.name} (In stock: {i.quantity} {i.unit})</option>)}
                        </select>
                      </div>
                      <div className="w-24">
                        <label className="block text-xs font-bold text-slate-700 mb-1">Qty</label>
                        <NumberInput integer min={1} required value={line.quantity} onChange={v => updateLineItem(idx, 'quantity', v)} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 bg-white" />
                      </div>
                      <div className="w-32">
                        <label className="block text-xs font-bold text-slate-700 mb-1">Unit Cost</label>
                        <NumberInput step={0.01} min={0} required value={line.unitCost} onChange={v => updateLineItem(idx, 'unitCost', v)} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 bg-white font-mono" />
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
                    <span className="text-gray-500 text-sm">Order Total</span>
                    <div className="text-2xl font-bold text-blue-600">{formatGHC(grandTotal)}</div>
                    <p className="text-xs text-slate-400 mt-1">Stock is not updated until you receive the order</p>
                  </div>
                  <div className="flex gap-3">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                    <ActionButton type="submit" loading={submittingOrder} loadingText="Placing..." className="px-6 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-sm disabled:opacity-60">
                      Place Order
                    </ActionButton>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Receive Modal */}
        {isReceiveModalOpen && orderToReceive && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
              <div className="flex justify-between items-center p-5 border-b border-gray-100">
                <h2 className="text-lg font-bold text-slate-900">Receive Order {orderToReceive.orderNumber}</h2>
                <button onClick={() => setIsReceiveModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
              </div>
              <form onSubmit={submitReceive} className="p-5 space-y-4">
                <p className="text-sm text-slate-600">This will add stock to inventory and mark the order as received.</p>
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Receipt / Invoice Ref</label>
                  <input required value={receiveForm.referenceNumber} onChange={e => setReceiveForm(p => ({ ...p, referenceNumber: e.target.value }))} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">Date Received</label>
                  <input type="date" required value={receiveForm.receivedDate} onChange={e => setReceiveForm(p => ({ ...p, receivedDate: e.target.value }))} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 outline-none" />
                </div>
                <div className="space-y-3">
                  {receiveLines.map((line, idx) => (
                    <div key={line.itemId} className="bg-emerald-50/50 p-3 rounded-xl border border-emerald-100 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{line.name}</p>
                          <p className="text-xs text-slate-500">Remaining: {line.max} {line.unit}</p>
                          {isOwner && (
                            <p className="text-xs text-slate-400 mt-0.5">Cost: {formatGHC(line.unitCost)} / {line.unit}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Qty</label>
                          <NumberInput
                            integer
                            min={0}
                            max={line.max}
                            value={line.quantity}
                            onChange={v => setReceiveLines(prev => prev.map((l, i) => i === idx ? { ...l, quantity: Math.min(v, line.max) } : l))}
                            className="w-24 px-3 py-2 border border-emerald-300 rounded-xl text-sm font-bold text-center text-slate-900 bg-white"
                          />
                        </div>
                      </div>
                      {isOwner && (
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Selling Price (GH₵)</label>
                          <NumberInput
                            step={0.01}
                            min={0}
                            value={line.sellingPrice}
                            onChange={v => setReceiveLines(prev => prev.map((l, i) => i === idx ? { ...l, sellingPrice: v } : l))}
                            className="w-full px-3 py-2 border border-emerald-300 rounded-xl text-sm font-semibold text-slate-900 bg-white font-mono"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={() => setIsReceiveModalOpen(false)} className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl">Cancel</button>
                  <ActionButton type="submit" loading={receivingOrder} loadingText="Receiving..." className="px-4 py-2.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md shadow-emerald-600/20 disabled:opacity-60">
                    Receive & Update Stock
                  </ActionButton>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      <PaymentModal
        open={!!paymentContext}
        payment={paymentContext}
        onClose={() => { setPaymentContext(null); refreshOrdersData(); }}
        onComplete={() => refreshOrdersData()}
      />
    </AppShell>
  );
}
