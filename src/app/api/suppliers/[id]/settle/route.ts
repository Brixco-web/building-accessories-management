import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

type ExpenseInput = { label: string; amount: number };

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if ((session.user as { role: string }).role !== 'OWNER') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const {
      goodsCost,
      amountPaid,
      expenses = [],
      notes,
      context,
      referenceLabel,
    } = body as {
      goodsCost: number;
      amountPaid: number;
      expenses?: ExpenseInput[];
      notes?: string;
      context: 'order' | 'stock_in';
      referenceLabel?: string;
    };

    const goods = Number(goodsCost) || 0;
    const paid = Number(amountPaid) || 0;
    const expenseLines = (expenses as ExpenseInput[])
      .filter(e => e.label?.trim() && Number(e.amount) > 0)
      .map(e => ({ label: e.label.trim(), amount: Number(e.amount) }));

    const expensesTotal = expenseLines.reduce((s, e) => s + e.amount, 0);
    const totalDue = goods + expensesTotal;

    if (paid < 0) return NextResponse.json({ error: 'Invalid payment amount' }, { status: 400 });
    if (paid > totalDue) {
      return NextResponse.json({ error: 'Payment cannot exceed total due' }, { status: 400 });
    }

    const supplier = await prisma.supplier.findUnique({ where: { id } });
    if (!supplier) return NextResponse.json({ error: 'Supplier not found' }, { status: 404 });

    // stock_in: goods cost adds to balance; order: goods already tracked as pending order debt
    const balanceChange =
      (context === 'stock_in' ? goods : 0) + expensesTotal - paid;

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.supplier.update({
        where: { id },
        data: { balanceOwed: (supplier.balanceOwed ?? 0) + balanceChange },
      });

      if (paid > 0) {
        const expenseDetail =
          expenseLines.length > 0
            ? ` (+ ${expenseLines.map(e => `${e.label}: GH₵ ${e.amount.toFixed(2)}`).join(', ')})`
            : '';
        const ref = referenceLabel ? ` — ${referenceLabel}` : '';
        const noteSuffix = notes?.trim() ? ` — ${notes.trim()}` : '';

        await tx.activityLog.create({
          data: {
            action: 'SUPPLIER_PAYMENT',
            details: `Payment of GH₵ ${paid.toFixed(2)} to ${supplier.name}${expenseDetail}${ref}${noteSuffix}`,
            userId: (session.user as { id: string }).id,
          },
        });
      }

      if (balanceChange !== 0 && paid === 0 && totalDue > 0) {
        await tx.activityLog.create({
          data: {
            action: 'SUPPLIER_EDITED',
            details: `Recorded GH₵ ${totalDue.toFixed(2)} payable to ${supplier.name}${referenceLabel ? ` (${referenceLabel})` : ''}${notes?.trim() ? ` — ${notes.trim()}` : ''}`,
            userId: (session.user as { id: string }).id,
          },
        });
      }

      return result;
    });

    return NextResponse.json({
      supplier: updated,
      totalDue,
      amountPaid: paid,
      balanceChange,
      unpaid: totalDue - paid,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
