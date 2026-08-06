import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

function computeOrderDebt(
  orders: { status: string; items: { quantityOrdered: number; quantityReceived: number; unitCost: number }[] }[]
) {
  return orders
    .filter(o => o.status === 'PENDING' || o.status === 'PARTIALLY_RECEIVED')
    .reduce((sum, order) => {
      const remaining = order.items.reduce(
        (s, line) => s + (line.quantityOrdered - line.quantityReceived) * line.unitCost,
        0
      );
      return sum + remaining;
    }, 0);
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if ((session.user as { role: string }).role !== 'OWNER') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { amount, notes } = body;
    const paymentAmount = Number(amount);

    if (!paymentAmount || paymentAmount <= 0) {
      return NextResponse.json({ error: 'Invalid payment amount' }, { status: 400 });
    }

    const supplier = await prisma.supplier.findUnique({
      where: { id },
      include: {
        orders: {
          where: { status: { in: ['PENDING', 'PARTIALLY_RECEIVED'] } },
          include: { items: true },
        },
      },
    });

    if (!supplier) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const orderDebt = computeOrderDebt(supplier.orders);
    const totalOwed = Math.max(0, (supplier.balanceOwed ?? 0) + orderDebt);

    if (paymentAmount > totalOwed) {
      return NextResponse.json({ error: `Payment exceeds amount owed (${totalOwed.toFixed(2)})` }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.supplier.update({
        where: { id },
        data: { balanceOwed: (supplier.balanceOwed ?? 0) - paymentAmount },
      });

      await tx.activityLog.create({
        data: {
          action: 'SUPPLIER_PAYMENT',
          details: notes
            ? `Payment of GH₵ ${paymentAmount.toFixed(2)} to ${supplier.name} — ${notes}`
            : `Payment of GH₵ ${paymentAmount.toFixed(2)} to ${supplier.name}`,
          userId: (session.user as { id: string }).id,
        },
      });

      return result;
    });

    const newTotalOwed = Math.max(0, updated.balanceOwed + orderDebt);

    return NextResponse.json({
      ...updated,
      amountOwed: newTotalOwed,
      amountPaid: paymentAmount,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
