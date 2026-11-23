import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const customers = await prisma.customer.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { credits: true } },
      },
    });

    return NextResponse.json(
      customers.map(c => ({
        ...c,
        amountOwed: c.balanceOwed,
      }))
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { name, phone, notes, balanceOwed } = body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Customer name is required' }, { status: 400 });
    }

    const customer = await prisma.customer.create({
      data: {
        name: name.trim(),
        phone: phone || null,
        notes: notes || null,
        balanceOwed: balanceOwed !== undefined ? Number(balanceOwed) : 0,
      },
    });

    await prisma.activityLog.create({
      data: {
        action: 'CUSTOMER_CREATED',
        details: `Created customer: ${customer.name}`,
        userId: (session.user as { id: string }).id,
      },
    });

    return NextResponse.json(customer, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
