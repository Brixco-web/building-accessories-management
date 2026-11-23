import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const paymentAmount = Number(body.amount);
    const notes = typeof body.notes === 'string' ? body.notes : '';

    if (!paymentAmount || paymentAmount <= 0) {
      return NextResponse.json({ error: 'Invalid payment amount' }, { status: 400 });
    }

    const result = await prisma.$transaction(async tx => {
      const customer = await tx.customer.findUnique({ where: { id } });
      if (!customer) throw new Error('Not found');
      if (paymentAmount > customer.balanceOwed) {
        throw new Error(`Payment exceeds amount owed (${customer.balanceOwed.toFixed(2)})`);
      }

      const openCredits = await tx.customerCredit.findMany({
        where: { customerId: id, amountOwed: { gt: 0 } },
        orderBy: { createdAt: 'asc' },
      });

      let remaining = paymentAmount;
      for (const credit of openCredits) {
        if (remaining <= 0) break;
        const applied = Math.min(remaining, credit.amountOwed);
        await tx.customerCredit.update({
          where: { id: credit.id },
          data: {
            amountPaid: credit.amountPaid + applied,
            amountOwed: credit.amountOwed - applied,
          },
        });
        remaining -= applied;
      }

      const updated = await tx.customer.update({
        where: { id },
        data: { balanceOwed: { decrement: paymentAmount } },
      });

      await tx.activityLog.create({
        data: {
          action: 'CUSTOMER_PAYMENT',
          details: notes
            ? `Received GH₵ ${paymentAmount.toFixed(2)} from ${customer.name} — ${notes}`
            : `Received GH₵ ${paymentAmount.toFixed(2)} from ${customer.name}`,
          userId: (session.user as { id: string }).id,
        },
      });

      return updated;
    });

    return NextResponse.json({
      ...result,
      amountOwed: result.balanceOwed,
      amountPaid: paymentAmount,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    const status = message === 'Not found' ? 404 : message.includes('exceeds') ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
