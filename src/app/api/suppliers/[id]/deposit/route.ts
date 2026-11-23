import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if ((session.user as { role: string }).role !== 'OWNER') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const amount = Number(body.amount);
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Deposit amount must be positive' }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.findUnique({ where: { id } });
      if (!supplier) throw new Error('Supplier not found');

      await tx.supplierDeposit.create({
        data: {
          supplierId: id,
          amount,
          notes: notes || null,
        },
      });

      const result = await tx.supplier.update({
        where: { id },
        data: { depositBalance: (supplier.depositBalance ?? 0) + amount },
      });

      await tx.activityLog.create({
        data: {
          action: 'SUPPLIER_DEPOSIT',
          details: notes
            ? `Deposited GH₵ ${amount.toFixed(2)} with ${supplier.name} for future goods — ${notes}`
            : `Deposited GH₵ ${amount.toFixed(2)} with ${supplier.name} for future goods`,
          userId: (session.user as { id: string }).id,
        },
      });

      return result;
    });

    return NextResponse.json(updated, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    const status = message === 'Supplier not found' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
