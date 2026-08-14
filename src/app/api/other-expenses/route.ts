import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';
import type { Session } from 'next-auth';

function requireOwner(session: Session | null) {
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if ((session.user as { role: string }).role !== 'OWNER') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  return null;
}

function monthRange(month: number, year: number) {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 1);
  return { start, end };
}

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const authError = requireOwner(session);
    if (authError) return authError;

    const { searchParams } = new URL(req.url);
    const month = parseInt(searchParams.get('month') || String(new Date().getMonth() + 1));
    const year = parseInt(searchParams.get('year') || String(new Date().getFullYear()));
    const { start, end } = monthRange(month, year);

    const expenses = await prisma.otherExpense.findMany({
      where: { expenseDate: { gte: start, lt: end } },
      orderBy: { expenseDate: 'desc' },
      include: { createdBy: { select: { fullName: true } } },
    });

    const total = expenses.reduce((s, e) => s + e.amount, 0);
    return NextResponse.json({ expenses, total, month, year });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const authError = requireOwner(session);
    if (authError) return authError;

    const body = await req.json();
    const { label, amount, notes, expenseDate } = body;
    const userId = (session!.user as { id: string }).id;

    if (!label?.trim()) {
      return NextResponse.json({ error: 'Expense label is required' }, { status: 400 });
    }
    if (!Number(amount) || Number(amount) <= 0) {
      return NextResponse.json({ error: 'Amount must be greater than 0' }, { status: 400 });
    }

    const expense = await prisma.$transaction(async (tx) => {
      const created = await tx.otherExpense.create({
        data: {
          label: label.trim(),
          amount: Number(amount),
          notes: notes?.trim() || null,
          expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
          createdByUserId: userId,
        },
        include: { createdBy: { select: { fullName: true } } },
      });

      await tx.activityLog.create({
        data: {
          action: 'EXPENSE_CREATED',
          details: `Other expense: ${created.label} — GH₵${created.amount.toFixed(2)}`,
          userId,
        },
      });

      return created;
    });

    return NextResponse.json(expense, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
