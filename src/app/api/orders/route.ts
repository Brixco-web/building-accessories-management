import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const orders = await prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        supplier: true,
        items: { include: { item: true } },
        createdBy: true,
      },
    });
    return NextResponse.json(orders);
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
    const { orderNumber, supplierId, notes, items, orderDate, expectedDate } = body;

    if (!items?.length) {
      return NextResponse.json({ error: 'At least one item required' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      let totalCost = 0;
      let totalQty = 0;

      for (const i of items) {
        totalCost += Number(i.quantity) * Number(i.unitCost);
        totalQty += Number(i.quantity);
      }

      const order = await tx.order.create({
        data: {
          orderNumber,
          supplierId,
          notes,
          totalCost,
          orderDate: orderDate ? new Date(orderDate) : undefined,
          expectedDate: expectedDate ? new Date(expectedDate) : undefined,
          createdByUserId: (session.user as { id: string }).id,
          items: {
            create: items.map((i: { itemId: string; quantity: number; unitCost: number }) => ({
              itemId: i.itemId,
              quantityOrdered: Number(i.quantity),
              unitCost: Number(i.unitCost),
              totalCost: Number(i.quantity) * Number(i.unitCost),
            })),
          },
        },
        include: { supplier: true, items: { include: { item: true } } },
      });

      await tx.activityLog.create({
        data: {
          action: 'ORDER_CREATED',
          details: `Placed order ${orderNumber} for ${totalQty} items from ${order.supplier.name}`,
          quantityChange: totalQty,
          userId: (session.user as { id: string }).id,
        },
      });

      return order;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
