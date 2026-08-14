import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';
import { parseCursor, parseLimit } from '@/lib/queries/pagination';

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const limit = parseLimit(searchParams, 50);
    const cursor = parseCursor(searchParams);

    const orders = await prisma.order.findMany({
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        orderNumber: true,
        orderDate: true,
        expectedDate: true,
        status: true,
        notes: true,
        totalCost: true,
        createdAt: true,
        supplier: { select: { id: true, name: true } },
        items: {
          select: {
            id: true,
            quantityOrdered: true,
            quantityReceived: true,
            unitCost: true,
            totalCost: true,
            item: { select: { id: true, name: true, unit: true, sellingPrice: true, costPrice: true } },
          },
        },
        createdBy: { select: { fullName: true } },
      },
    });

    const hasMore = orders.length > limit;
    const data = hasMore ? orders.slice(0, limit) : orders;
    const nextCursor = hasMore ? data[data.length - 1]?.id ?? null : null;

    return NextResponse.json({ data, nextCursor, hasMore });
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
