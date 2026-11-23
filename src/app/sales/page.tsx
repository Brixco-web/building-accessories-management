'use client';

import React, { useState } from 'react';
import AppShell from '@/components/AppShell';
import NumberInput from '@/components/NumberInput';
import ActionButton from '@/components/ActionButton';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { useSession } from 'next-auth/react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchJson, normalizePaginated, PaginatedResponse } from '@/lib/api/client';
import { queryKeys, staleTimes } from '@/lib/api/query-keys';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Plus, Trash2, X, Calendar, DollarSign, TrendingUp, PlusCircle, Tag, Printer, UserPlus } from 'lucide-react';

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
  discountType?: 'NONE' | 'MONEY' | 'FREE_ITEM';
  discountAmount?: number;
  customerReference?: string;
  saleReference?: string;
  notes?: string;
  createdBy?: { fullName: string };
  dispatchedAt: string;
};

type DiscountTypeOption = 'NONE' | 'MONEY' | 'FREE_ITEM';

type Item = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  sellingPrice: number;
  costPrice: number;
};

type CustomerOption = {
  id: string;
  name: string;
  balanceOwed: number;
};

type PaymentTypeOption = 'FULL' | 'PARTIAL' | 'CREDIT';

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
  const queryClient = useQueryClient();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const todayStr = new Date().toISOString().split('T')[0];

  const [saleForm, setSaleForm] = useState({
    dispatchedAt: todayStr,
    customerReference: '',
    notes: '',
  });
  const [lineItems, setLineItems] = useState<SaleLine[]>([emptyLine()]);
  const [discountType, setDiscountType] = useState<DiscountTypeOption>('NONE');
  const [moneyDiscount, setMoneyDiscount] = useState(0);
  const [freeItemId, setFreeItemId] = useState('');
  const [freeQuantity, setFreeQuantity] = useState(1);
  const [paymentType, setPaymentType] = useState<PaymentTypeOption>('FULL');
  const [amountPaid, setAmountPaid] = useState(0);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');

  const { data: items = [] } = useQuery({
    queryKey: queryKeys.items('picker'),
    queryFn: () => fetchJson<Item[]>('/api/items?mode=picker'),
    staleTime: staleTimes.itemsPicker,
  });

  const { data: customers = [] } = useQuery({
    queryKey: queryKeys.customers,
    queryFn: () => fetchJson<CustomerOption[]>('/api/customers'),
    staleTime: staleTimes.default,
  });

  const {
    data: salesPages,
    isLoading: salesLoading,
    isError: salesError,
    error: salesErrorDetail,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: queryKeys.stockOut,
    queryFn: async ({ pageParam }) => {
      const url = pageParam ? `/api/stock-out?cursor=${pageParam}` : '/api/stock-out';
      const payload = await fetchJson<PaginatedResponse<Sale> | Sale[]>(url);
      return normalizePaginated(payload);
    },
    initialPageParam: null as string | null,
    getNextPageParam: lastPage => (lastPage.hasMore ? lastPage.nextCursor ?? undefined : undefined),
    staleTime: staleTimes.default,
  });

  const sales = salesPages?.pages.flatMap(page => page.data) ?? [];
  const loading = salesLoading;

  const refreshSalesData = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.stockOut });
    queryClient.invalidateQueries({ queryKey: queryKeys.items('picker') });
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    queryClient.invalidateQueries({ queryKey: queryKeys.customers });
  };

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
  const subtotal = lineItems.reduce((sum, l) => sum + lineTotal(l), 0);
  const appliedMoneyDiscount = discountType === 'MONEY' ? Math.min(moneyDiscount, subtotal) : 0;
  const grandTotal = Math.max(0, subtotal - appliedMoneyDiscount);
  const grandProfit = lineItems.reduce((sum, l) => sum + lineProfit(l), 0) - appliedMoneyDiscount;
  const effectivePaid =
    paymentType === 'FULL'
      ? grandTotal
      : paymentType === 'CREDIT'
        ? 0
        : Math.min(Math.max(0, amountPaid || grandTotal / 2), grandTotal);
  const amountOwed = Math.max(0, grandTotal - effectivePaid);

  const discountLabel = (s: Sale) => {
    if (s.discountType === 'MONEY' && (s.discountAmount ?? 0) > 0) {
      return `−${formatGHC(s.discountAmount!)} off`;
    }
    if (s.discountType === 'FREE_ITEM') return 'Free item';
    return null;
  };

  const { run: submitForm, loading: submittingSale } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const validLines = lineItems.filter(l => l.itemId && l.quantity > 0);
    if (validLines.length === 0) return setErrorMsg('Add at least one item to sell');

    if (discountType === 'MONEY' && moneyDiscount <= 0) {
      return setErrorMsg('Enter a money discount amount greater than 0');
    }
    if (discountType === 'MONEY' && moneyDiscount > subtotal) {
      return setErrorMsg('Money discount cannot exceed the sale subtotal');
    }
    if (discountType === 'FREE_ITEM') {
      if (!freeItemId) return setErrorMsg('Select the free item to give away');
      if (freeQuantity <= 0) return setErrorMsg('Free item quantity must be greater than 0');
      const freeItem = getItem(freeItemId);
      if (!freeItem) return setErrorMsg('Invalid free item selected');
      if (freeQuantity > freeItem.quantity) {
        return setErrorMsg(`Not enough stock for free item ${freeItem.name} (available: ${freeItem.quantity})`);
      }
    }

    if ((paymentType === 'PARTIAL' || paymentType === 'CREDIT') && !selectedCustomerId) {
      return setErrorMsg('Select or add a customer for credit or half payment');
    }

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
        discount:
          discountType === 'NONE'
            ? { type: 'NONE' }
            : discountType === 'MONEY'
              ? { type: 'MONEY', moneyAmount: Number(moneyDiscount) }
              : {
                  type: 'FREE_ITEM',
                  freeItemId,
                  freeQuantity: Number(freeQuantity),
                },
        payment: {
          type: paymentType,
          amountPaid: effectivePaid,
          customerId: selectedCustomerId || undefined,
        },
      };

      const res = await fetch('/api/stock-out', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setIsModalOpen(false);
        refreshSalesData();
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
      if (res.ok) refreshSalesData();
      else alert('Failed to delete sale');
    } catch {
      alert('Error deleting sale');
    }
  });

  const downloadReceiptPDF = (targetSale: Sale) => {
    const doc = new jsPDF({ unit: 'mm', format: [105, 160] });

    const groupSales = targetSale.saleReference
      ? sales.filter(s => s.saleReference === targetSale.saleReference)
      : [targetSale];

    const receiptNo = targetSale.saleReference || `REC-${targetSale.id.substring(0, 8).toUpperCase()}`;
    const dateFormatted = new Date(targetSale.dispatchedAt).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const issuedBy = targetSale.createdBy?.fullName || (session?.user as { fullName?: string })?.fullName || 'Staff';
    const customer = targetSale.customerReference || 'Cash Customer';

    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('APEX BUILDING ACCESSORIES', 52.5, 12, { align: 'center' });

    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text('Hardware, Building Supplies & Tools', 52.5, 17, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(16, 185, 129);
    doc.text('OFFICIAL SALES RECEIPT', 52.5, 22, { align: 'center' });

    doc.setLineWidth(0.3);
    doc.setDrawColor(226, 232, 240);
    doc.line(7, 25, 98, 25);

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(`Receipt No: ${receiptNo}`, 7, 30);
    doc.text(`Date: ${dateFormatted}`, 7, 35);
    doc.text(`Customer: ${customer}`, 7, 40);
    doc.text(`Issued By: ${issuedBy}`, 7, 45);

    const columns = ['Item Description', 'Qty', 'Unit Price', 'Total'];
    const rows = groupSales.map(s => [
      s.item?.name || 'Item',
      `${s.quantity} ${s.item?.unit || 'pcs'}`,
      formatGHC(s.sellingPrice),
      formatGHC(s.totalAmount),
    ]);

    const grandTotal = groupSales.reduce((sum, s) => sum + s.totalAmount, 0);

    autoTable(doc, {
      head: [columns],
      body: rows,
      startY: 49,
      margin: { left: 7, right: 7 },
      theme: 'grid',
      styles: { fontSize: 7, cellPadding: 2, textColor: [30, 41, 59] },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
      columnStyles: {
        1: { halign: 'center' },
        2: { halign: 'right' },
        3: { halign: 'right', fontStyle: 'bold' },
      },
    });

    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 80;

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`TOTAL PAID: ${formatGHC(grandTotal)}`, 98, finalY + 7, { align: 'right' });

    doc.setLineWidth(0.2);
    doc.setDrawColor(200);
    doc.line(7, finalY + 11, 98, finalY + 11);

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text('Thank you for shopping with Attachris Venturs!', 52.5, finalY + 16, { align: 'center' });
    doc.text('Goods sold in good condition. No refund after 7 days.', 52.5, finalY + 20, { align: 'center' });

    doc.save(`Receipt-${receiptNo}.pdf`);
  };

  const openModal = () => {
    setSaleForm({
      dispatchedAt: todayStr,
      customerReference: '',
      notes: '',
    });
    setLineItems([emptyLine()]);
    setDiscountType('NONE');
    setMoneyDiscount(0);
    setFreeItemId('');
    setFreeQuantity(1);
    setPaymentType('FULL');
    setAmountPaid(0);
    setSelectedCustomerId('');
    setShowAddCustomer(false);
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

        {salesError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            Could not load sales records{salesErrorDetail?.message ? `: ${salesErrorDetail.message}` : ''}.
          </div>
        )}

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
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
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
                  <th className="px-6 py-4 text-right">Action</th>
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
                      <td className="px-6 py-4 text-right"><div className="h-4 bg-gray-200 rounded w-12 ml-auto" /></td>
                    </tr>
                  ))
                ) : sales.length === 0 ? (
                  <tr>
                    <td colSpan={isOwner ? 9 : 7} className="px-6 py-12 text-center text-gray-400">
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
                        {discountLabel(s) && (
                          <span className="ml-2 inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            {discountLabel(s)}
                          </span>
                        )}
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
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => downloadReceiptPDF(s)}
                            title="Download Sales Receipt PDF"
                            className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors flex items-center gap-1 text-xs font-semibold"
                          >
                            <Printer size={16} />
                            <span className="hidden lg:inline">Receipt</span>
                          </button>
                          {isOwner && (
                            <ActionButton
                              onClick={() => deleteSale(s.id)}
                              loading={deletingSale}
                              disabled={deletingSale}
                              className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-50"
                            >
                              <Trash2 size={16} />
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
                <div key={i} className="px-4 py-3.5 space-y-2.5 animate-pulse">
                  <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                  <div className="flex justify-between">
                    <div className="h-4 bg-gray-200 rounded w-20"></div>
                    <div className="h-4 bg-gray-200 rounded w-16"></div>
                  </div>
                </div>
              ))
            ) : sales.length === 0 ? (
              <div className="px-4 py-12 text-center text-gray-400">No sales recorded yet.</div>
            ) : (
              sales.map(s => (
                <div key={s.id} className="px-4 py-3.5 hover:bg-gray-50 transition-colors">
                  <div className="flex items-start gap-2 min-w-0">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{s.item?.name}</p>
                      {s.customerReference && (
                        <p className="text-xs text-gray-400 truncate mt-0.5">{s.customerReference}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => downloadReceiptPDF(s)}
                        title="Download Sales Receipt PDF"
                        className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                      >
                        <Printer size={16} />
                      </button>
                      {isOwner && (
                        <ActionButton
                          onClick={() => deleteSale(s.id)}
                          loading={deletingSale}
                          disabled={deletingSale}
                          className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-50"
                        >
                          <Trash2 size={16} />
                        </ActionButton>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-2">
                    <div className="min-w-0">
                      <p className="text-xs text-gray-500 font-medium">
                        {new Date(s.dispatchedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {s.quantity} {s.item?.unit || 'pcs'} × {formatGHC(s.sellingPrice)}
                        {discountLabel(s) && (
                          <span className="ml-1.5 inline-flex px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            {discountLabel(s)}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-right">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none">Total</p>
                        <p className="text-sm font-bold text-slate-900 font-mono mt-0.5">{formatGHC(s.totalAmount)}</p>
                      </div>
                      {isOwner && (
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 leading-none">Profit</p>
                          <p className="text-sm font-bold text-emerald-600 font-mono mt-0.5">+{formatGHC(s.profit || 0)}</p>
                        </div>
                      )}
                    </div>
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
              {isFetchingNextPage ? 'Loading…' : 'Load more sales'}
            </button>
          </div>
        )}

        {isModalOpen && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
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

                <div className="mb-6 border-t border-slate-100 pt-4">
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider flex items-center gap-2 mb-3">
                    <Tag className="w-4 h-4 text-amber-600" /> Discount (Optional)
                  </h3>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {([
                      ['NONE', 'No Discount'],
                      ['MONEY', 'Money (GH₵)'],
                      ['FREE_ITEM', 'Free Item'],
                    ] as const).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setDiscountType(value)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                          discountType === value
                            ? 'bg-amber-600 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {discountType === 'MONEY' && (
                    <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 max-w-xs">
                      <label className="block text-xs font-bold text-amber-900 uppercase tracking-wider mb-1.5">
                        Discount Amount (GH₵)
                      </label>
                      <NumberInput
                        min={0}
                        max={subtotal}
                        step={0.01}
                        value={moneyDiscount}
                        onChange={setMoneyDiscount}
                        className="w-full px-3 py-2.5 border border-amber-200 rounded-xl text-sm font-mono font-bold bg-white"
                      />
                      <p className="text-xs text-amber-700 mt-2">Taken off the total sale amount.</p>
                    </div>
                  )}

                  {discountType === 'FREE_ITEM' && (
                    <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 space-y-3">
                      <p className="text-xs text-emerald-800 font-medium">Give a free item — stock is reduced but no charge to customer.</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-emerald-900 uppercase tracking-wider mb-1.5">Free Item</label>
                          <select
                            value={freeItemId}
                            onChange={e => setFreeItemId(e.target.value)}
                            className="w-full px-3 py-2.5 border border-emerald-200 rounded-xl text-sm font-semibold bg-white"
                          >
                            <option value="">Select item...</option>
                            {items.map(i => (
                              <option key={i.id} value={i.id}>
                                {i.name} ({i.quantity} {i.unit} available)
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-emerald-900 uppercase tracking-wider mb-1.5">Quantity</label>
                          <NumberInput
                            integer
                            min={1}
                            value={freeQuantity}
                            onChange={setFreeQuantity}
                            className="w-full px-3 py-2.5 border border-emerald-200 rounded-xl text-sm font-semibold bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                </div>

                <div className="mb-6 border-t border-slate-100 pt-4">
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider mb-3">Payment</h3>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {([
                      ['FULL', 'Full payment'],
                      ['PARTIAL', 'Half payment'],
                      ['CREDIT', 'On credit'],
                    ] as const).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => {
                          setPaymentType(value);
                          if (value === 'PARTIAL') setAmountPaid(grandTotal / 2);
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                          paymentType === value
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {paymentType === 'PARTIAL' && (
                    <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 max-w-xs mb-4">
                      <label className="block text-xs font-bold text-amber-900 uppercase tracking-wider mb-1.5">
                        Amount paid now (GH₵)
                      </label>
                      <NumberInput
                        min={0}
                        max={grandTotal}
                        step={0.01}
                        value={effectivePaid}
                        onChange={setAmountPaid}
                        className="w-full px-3 py-2.5 border border-amber-200 rounded-xl text-sm font-mono font-bold bg-white"
                      />
                    </div>
                  )}

                  <div className="bg-slate-50 rounded-xl p-4 mb-4 space-y-2 max-w-md">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Paid now</span>
                      <span className="font-mono font-bold">{formatGHC(effectivePaid)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-rose-700 font-semibold">Still owing</span>
                      <span className="font-mono font-bold text-rose-700">{formatGHC(amountOwed)}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                        {paymentType === 'FULL' ? 'Customer (optional)' : 'Customer'}
                      </label>
                      <select
                        value={selectedCustomerId}
                        onChange={e => setSelectedCustomerId(e.target.value)}
                        className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold bg-white"
                      >
                        <option value="">{paymentType === 'FULL' ? 'Walk-in customer' : 'Select customer...'}</option>
                        {customers.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                            {c.balanceOwed > 0 ? ` (owes ${formatGHC(c.balanceOwed)})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    {paymentType === 'FULL' && !selectedCustomerId && (
                      <div>
                        <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                          Walk-in name / project
                        </label>
                        <input
                          name="customerReference"
                          placeholder="e.g. Ama Osei / Site A"
                          value={saleForm.customerReference}
                          onChange={handleFormChange}
                          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold"
                        />
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAddCustomer(v => !v)}
                    className="mt-3 text-sm text-amber-700 hover:text-amber-800 flex items-center gap-1.5 font-bold"
                  >
                    <UserPlus size={16} /> Add new customer
                  </button>

                  {showAddCustomer && (
                    <div className="mt-3 bg-white border border-slate-200 rounded-xl p-4 space-y-3 max-w-md">
                      <input
                        value={newCustomerName}
                        onChange={e => setNewCustomerName(e.target.value)}
                        placeholder="Customer name"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
                      />
                      <input
                        value={newCustomerPhone}
                        onChange={e => setNewCustomerPhone(e.target.value)}
                        placeholder="Phone (optional)"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!newCustomerName.trim()) return setErrorMsg('Customer name is required');
                          const res = await fetch('/api/customers', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ name: newCustomerName.trim(), phone: newCustomerPhone }),
                          });
                          if (!res.ok) {
                            const err = await res.json().catch(() => ({}));
                            return setErrorMsg(err.error || 'Failed to add customer');
                          }
                          const created = await res.json();
                          queryClient.invalidateQueries({ queryKey: queryKeys.customers });
                          setSelectedCustomerId(created.id);
                          setNewCustomerName('');
                          setNewCustomerPhone('');
                          setShowAddCustomer(false);
                          setErrorMsg('');
                        }}
                        className="px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold"
                      >
                        Save customer
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-6 border-t border-gray-100">
                  <div className="bg-slate-50 p-4 rounded-xl space-y-2 flex-1">
                    {discountType === 'MONEY' && appliedMoneyDiscount > 0 && (
                      <>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-slate-500">Subtotal</span>
                          <span className="font-mono text-slate-700">{formatGHC(subtotal)}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-amber-700 font-semibold">Money Discount</span>
                          <span className="font-mono text-amber-700">−{formatGHC(appliedMoneyDiscount)}</span>
                        </div>
                      </>
                    )}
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
                      disabled={submittingSale || lineItems.filter(l => l.itemId && l.quantity > 0).length === 0}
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
