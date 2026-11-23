'use client';

import { useEffect, useMemo, useState } from 'react';
import { X, Plus, Trash2, Wallet } from 'lucide-react';
import NumberInput from '@/components/NumberInput';
import ActionButton from '@/components/ActionButton';
import { useAsyncAction } from '@/hooks/useAsyncAction';

type ExpenseLine = { id: string; label: string; amount: number };

export type PaymentContext = {
  supplierId: string;
  supplierName: string;
  goodsCost: number;
  context: 'order' | 'stock_in';
  referenceLabel: string;
};

type PaymentModalProps = {
  open: boolean;
  payment: PaymentContext | null;
  onClose: () => void;
  onComplete: () => void;
};

const formatGHC = (amount: number) =>
  `GH₵ ${amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

let expenseId = 0;
const newExpense = (): ExpenseLine => ({ id: `exp-${++expenseId}`, label: '', amount: 0 });

export default function PaymentModal({ open, payment, onClose, onComplete }: PaymentModalProps) {
  const [expenses, setExpenses] = useState<ExpenseLine[]>([]);
  const [amountPaid, setAmountPaid] = useState(0);
  const [depositBalance, setDepositBalance] = useState(0);
  const [depositApplied, setDepositApplied] = useState(0);
  const [notes, setNotes] = useState('');

  const expensesTotal = useMemo(
    () => expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0),
    [expenses]
  );
  const totalDue = (payment?.goodsCost ?? 0) + expensesTotal;
  const maxDeposit = Math.max(0, Math.min(depositBalance, totalDue));
  const appliedDeposit = Math.max(0, Math.min(depositApplied, maxDeposit));
  const maxCash = Math.max(0, totalDue - appliedDeposit);
  const unpaid = Math.max(0, totalDue - amountPaid - appliedDeposit);

  const settlePayment = async (paid: number) => {
    const res = await fetch(`/api/suppliers/${payment!.supplierId}/settle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        goodsCost: payment!.goodsCost,
        amountPaid: paid,
        depositApplied: appliedDeposit,
        expenses: expenses.filter(e => e.label.trim() && e.amount > 0),
        notes,
        context: payment!.context,
        referenceLabel: payment!.referenceLabel,
      }),
    });
    if (res.ok) {
      onComplete();
      onClose();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || 'Failed to record payment');
    }
  };

  const { run: handleSubmit, loading: submitting } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    await settlePayment(amountPaid);
  });

  const { run: handleSkip, loading: skipping } = useAsyncAction(async () => {
    await settlePayment(0);
  });

  const busy = submitting || skipping;

  useEffect(() => {
    if (!open || !payment) return;
    setExpenses([newExpense()]);
    setNotes('');
    setDepositBalance(0);
    setDepositApplied(0);
    setAmountPaid(payment.goodsCost);

    let cancelled = false;
    fetch(`/api/suppliers/${payment.supplierId}`)
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (cancelled || !data) return;
        const held = Number(data.depositBalance) || 0;
        const applied = Math.min(held, payment.goodsCost);
        setDepositBalance(held);
        setDepositApplied(applied);
        setAmountPaid(Math.max(0, payment.goodsCost - applied));
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [open, payment]);

  const addExpense = () => {
    setExpenses(prev => [...prev, newExpense()]);
  };

  const removeExpense = (id: string) => {
    setExpenses(prev => prev.filter(e => e.id !== id));
  };

  const syncPaidToRemaining = (nextExpenses: ExpenseLine[], nextDeposit: number) => {
    const extra = nextExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const due = (payment?.goodsCost ?? 0) + extra;
    const applied = Math.max(0, Math.min(nextDeposit, depositBalance, due));
    setAmountPaid(Math.max(0, due - applied));
  };

  if (!open || !payment) return null;

  const updateExpense = (id: string, field: 'label' | 'amount', value: string | number) => {
    setExpenses(prev => {
      const next = prev.map(e => (e.id === id ? { ...e, [field]: value } : e));
      if (field === 'amount') syncPaidToRemaining(next, depositApplied);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl border border-gray-100 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <Wallet className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-semibold text-gray-800">Record Payment</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-sm">
            <p className="text-slate-600">
              Supplier: <span className="font-semibold text-slate-900">{payment.supplierName}</span>
            </p>
            <p className="text-slate-500 text-xs mt-1">{payment.referenceLabel}</p>
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Goods Cost (GH₵)</label>
            <p className="mt-1 px-3 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-800">
              {formatGHC(payment.goodsCost)}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Other Expenses</label>
              <button
                type="button"
                onClick={addExpense}
                className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
              >
                <Plus size={14} /> Add
              </button>
            </div>
            <div className="space-y-2">
              {expenses.map(exp => (
                <div key={exp.id} className="flex gap-2 items-center">
                  <input
                    type="text"
                    placeholder="e.g. Carriage"
                    value={exp.label}
                    onChange={e => updateExpense(exp.id, 'label', e.target.value)}
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                  <NumberInput
                    min={0}
                    step={0.01}
                    value={exp.amount}
                    onChange={v => updateExpense(exp.id, 'amount', v)}
                    placeholder="0.00"
                    className="w-28 px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                  {expenses.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeExpense(exp.id)}
                      className="p-2 text-slate-400 hover:text-red-500"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-100 p-3 flex justify-between items-center">
            <span className="text-xs font-bold uppercase text-amber-800">Total Due</span>
            <span className="font-bold font-mono text-amber-900">{formatGHC(totalDue)}</span>
          </div>

          {depositBalance > 0 && (
            <div>
              <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">
                Apply from deposit (GH₵)
              </label>
              <NumberInput
                min={0}
                max={maxDeposit}
                step={0.01}
                value={appliedDeposit}
                onChange={v => {
                  const next = Math.max(0, Math.min(v, maxDeposit));
                  setDepositApplied(next);
                  setAmountPaid(prev => Math.min(prev, Math.max(0, totalDue - next)));
                }}
                className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm font-mono font-bold focus:ring-2 focus:ring-emerald-500 outline-none"
              />
              <p className="text-xs text-emerald-700 mt-1">
                They currently hold {formatGHC(depositBalance)} from earlier deposits.
              </p>
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Cash paid now (GH₵)</label>
            <NumberInput
              min={0}
              max={maxCash}
              step={0.01}
              value={amountPaid}
              onChange={setAmountPaid}
              className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm font-mono font-bold focus:ring-2 focus:ring-emerald-500 outline-none"
            />
            <p className="text-xs text-slate-500 mt-1">Pay the remaining balance in cash, or leave it as debt</p>
          </div>

          {unpaid > 0 && (
            <p className="text-xs text-amber-700 font-medium bg-amber-50 px-3 py-2 rounded-lg">
              Unpaid balance of {formatGHC(unpaid)} will be added to what we owe them. Their remaining deposit is not netted off.
            </p>
          )}

          <div>
            <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Notes (Optional)</label>
            <input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. Mobile money ref, cheque no."
              className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
            <ActionButton
              type="button"
              onClick={handleSkip}
              loading={skipping}
              disabled={busy}
              loadingText="Saving..."
              className="px-4 py-2.5 text-sm font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 rounded-xl disabled:opacity-60"
            >
              Skip cash (keep deposit)
            </ActionButton>
            <ActionButton
              type="submit"
              loading={submitting}
              disabled={busy}
              loadingText="Saving..."
              className="px-4 py-2.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-xl shadow-sm"
            >
              {amountPaid > 0 || appliedDeposit > 0 ? 'Confirm Payment' : 'Save'}
            </ActionButton>
          </div>
        </form>
      </div>
    </div>
  );
}
