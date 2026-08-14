'use client';

import { useEffect, useMemo, useState } from 'react';
import { X, Plus, Trash2, Receipt } from 'lucide-react';
import NumberInput from '@/components/NumberInput';
import ActionButton from '@/components/ActionButton';
import { useAsyncAction } from '@/hooks/useAsyncAction';

type ExpenseLine = { id: string; label: string; amount: number };

type AddOtherExpenseModalProps = {
  open: boolean;
  month: string;
  year: string;
  onClose: () => void;
  onComplete: () => void;
};

let lineId = 0;
const newLine = (): ExpenseLine => ({ id: `line-${++lineId}`, label: '', amount: 0 });

export default function AddOtherExpenseModal({
  open,
  month,
  year,
  onClose,
  onComplete,
}: AddOtherExpenseModalProps) {
  const [lines, setLines] = useState<ExpenseLine[]>([newLine()]);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open) {
      setLines([newLine()]);
      setNotes('');
    }
  }, [open]);

  const total = useMemo(
    () => lines.reduce((s, l) => s + (Number(l.amount) || 0), 0),
    [lines]
  );

  const validLines = lines.filter(l => l.label.trim() && Number(l.amount) > 0);

  const { run: handleSubmit, loading: submitting } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    if (validLines.length === 0) {
      alert('Add at least one expense with a label and amount.');
      return;
    }

    const expenseDate = new Date(parseInt(year), parseInt(month) - 1, new Date().getDate()).toISOString();

    for (const line of validLines) {
      const res = await fetch('/api/other-expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: line.label.trim(),
          amount: Number(line.amount),
          notes: notes.trim() || undefined,
          expenseDate,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Failed to save expense');
        return;
      }
    }

    onComplete();
    onClose();
  });

  const addLine = () => setLines(prev => [...prev, newLine()]);
  const removeLine = (id: string) => setLines(prev => prev.filter(l => l.id !== id));
  const updateLine = (id: string, field: 'label' | 'amount', value: string | number) => {
    setLines(prev => prev.map(l => (l.id === id ? { ...l, [field]: value } : l)));
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl border border-gray-100 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-violet-600" />
            <h2 className="text-lg font-semibold text-gray-800">Add Other Expenses</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-sm text-slate-500">
            Record shop expenses such as rent, utilities, transport, or repairs for this period.
          </p>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Expense Lines</label>
              <button
                type="button"
                onClick={addLine}
                className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
              >
                <Plus size={14} /> Add line
              </button>
            </div>
            <div className="space-y-2">
              {lines.map(line => (
                <div key={line.id} className="flex gap-2 items-center">
                  <input
                    type="text"
                    placeholder="e.g. Rent, Electricity"
                    value={line.label}
                    onChange={e => updateLine(line.id, 'label', e.target.value)}
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-violet-500 outline-none"
                  />
                  <NumberInput
                    min={0}
                    step={0.01}
                    value={line.amount}
                    onChange={v => updateLine(line.id, 'amount', v)}
                    placeholder="0.00"
                    className="w-28 px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono focus:ring-2 focus:ring-violet-500 outline-none"
                  />
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLine(line.id)}
                      className="p-2 text-slate-400 hover:text-red-500"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {total > 0 && (
            <div className="rounded-xl bg-violet-50 border border-violet-100 p-3 flex justify-between items-center">
              <span className="text-xs font-bold uppercase text-violet-800">Total</span>
              <span className="font-bold font-mono text-violet-900">
                GH₵ {total.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Notes (Optional)</label>
            <input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. ECG bill for August"
              className="w-full mt-1 px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-violet-500 outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <ActionButton
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 text-sm font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              loading={submitting}
              loadingText="Saving..."
              className="px-4 py-2.5 text-sm font-bold text-white bg-violet-600 hover:bg-violet-700 disabled:opacity-60 rounded-xl shadow-sm"
            >
              Save Expenses
            </ActionButton>
          </div>
        </form>
      </div>
    </div>
  );
}
