import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

function computeAmountOwed(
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

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const suppliers = await prisma.supplier.findMany({
      orderBy: { name: 'asc' },
      include: {
        orders: {
          where: { status: { in: ['PENDING', 'PARTIALLY_RECEIVED'] } },
          include: { items: true },
        },
      },
    });

    const result = suppliers.map(({ orders, ...supplier }) => ({
      ...supplier,
      amountOwed: Math.max(0, (supplier.balanceOwed ?? 0) + computeAmountOwed(orders)),
    }));

    return NextResponse.json(result);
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
    const { name, contactPerson, phone, email, address, balanceOwed } = body;

    const supplier = await prisma.supplier.create({
      data: {
        name,
        contactPerson,
        phone,
        email,
        address,
        balanceOwed: balanceOwed !== undefined ? Number(balanceOwed) : 0,
      },
    });

    await prisma.activityLog.create({
      data: {
        action: 'SUPPLIER_CREATED',
        details: balanceOwed
          ? `Created supplier: ${name} with opening balance ${Number(balanceOwed)}`
          : `Created supplier: ${name}`,
        userId: (session.user as { id: string }).id,
      },
    });

    return NextResponse.json(supplier, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
