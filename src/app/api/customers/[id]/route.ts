import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        credits: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!customer) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const paymentLogs = await prisma.activityLog.findMany({
      where: {
        action: 'CUSTOMER_PAYMENT',
        details: { contains: customer.name },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        details: true,
        createdAt: true,
        user: { select: { fullName: true } },
      },
    });

    return NextResponse.json({
      ...customer,
      amountOwed: customer.balanceOwed,
      payments: paymentLogs,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { name, phone, notes, balanceOwed } = body;

    const customer = await prisma.customer.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(phone !== undefined && { phone }),
        ...(notes !== undefined && { notes }),
        ...(balanceOwed !== undefined && { balanceOwed: Number(balanceOwed) }),
      },
    });

    await prisma.activityLog.create({
      data: {
        action: 'CUSTOMER_EDITED',
        details: `Updated customer: ${customer.name}`,
        userId: (session.user as { id: string }).id,
      },
    });

    return NextResponse.json(customer);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if ((session.user as { role: string }).role !== 'OWNER') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const openCredits = await prisma.customerCredit.count({
      where: { customerId: id, amountOwed: { gt: 0 } },
    });
    if (openCredits > 0) {
      return NextResponse.json({ error: 'Cannot delete a customer who still owes money' }, { status: 400 });
    }

    const customer = await prisma.$transaction(async tx => {
      await tx.stockOut.updateMany({ where: { customerId: id }, data: { customerId: null } });
      await tx.customerCredit.deleteMany({ where: { customerId: id } });
      return tx.customer.delete({ where: { id } });
    });

    await prisma.activityLog.create({
      data: {
        action: 'CUSTOMER_DELETED',
        details: `Deleted customer: ${customer.name}`,
        userId: (session.user as { id: string }).id,
      },
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
