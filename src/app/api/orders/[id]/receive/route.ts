import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';
import { OrderStatus } from '@prisma/client';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { referenceNumber, receivedDate, notes, items } = body;

    if (!items?.length) {
      return NextResponse.json({ error: 'At least one item required' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id },
        include: { supplier: true, items: true },
      });
      if (!order) throw new Error('Order not found');
      if (order.status === 'CANCELLED' || order.status === 'RECEIVED') {
        throw new Error('Order cannot be received');
      }

      let totalCost = 0;
      let totalQty = 0;

      for (const incoming of items) {
        const line = order.items.find((i) => i.itemId === incoming.itemId);
        if (!line) throw new Error('Invalid order line item');
        const qty = Number(incoming.quantity);
        const remaining = line.quantityOrdered - line.quantityReceived;
        if (qty <= 0 || qty > remaining) {
          throw new Error(`Invalid receive quantity for ${line.itemId}`);
        }
        totalCost += qty * line.unitCost;
        totalQty += qty;
      }

      const stockIn = await tx.stockIn.create({
        data: {
          referenceNumber,
          supplierId: order.supplierId,
          orderId: order.id,
          notes: notes || `Received from order ${order.orderNumber}`,
          totalCost,
          receivedDate: receivedDate ? new Date(receivedDate) : undefined,
          createdByUserId: (session.user as { id: string }).id,
          items: {
            create: items.map((i: { itemId: string; quantity: number }) => {
              const line = order.items.find((l) => l.itemId === i.itemId)!;
              return {
                itemId: i.itemId,
                quantity: Number(i.quantity),
                unitCost: line.unitCost,
                totalCost: Number(i.quantity) * line.unitCost,
              };
            }),
          },
        },
      });

      for (const incoming of items) {
        const qty = Number(incoming.quantity);
        const itemUpdate: { quantity: { increment: number }; sellingPrice?: number } = {
          quantity: { increment: qty },
        };
        if (incoming.sellingPrice !== undefined && incoming.sellingPrice !== null) {
          itemUpdate.sellingPrice = Number(incoming.sellingPrice);
        }
        await tx.item.update({
          where: { id: incoming.itemId },
          data: itemUpdate,
        });
        await tx.orderItem.updateMany({
          where: { orderId: order.id, itemId: incoming.itemId },
          data: { quantityReceived: { increment: qty } },
        });
      }

      const updatedItems = await tx.orderItem.findMany({ where: { orderId: order.id } });
      const allReceived = updatedItems.every((i) => i.quantityReceived >= i.quantityOrdered);
      const anyReceived = updatedItems.some((i) => i.quantityReceived > 0);
      const newStatus: OrderStatus = allReceived
        ? 'RECEIVED'
        : anyReceived
          ? 'PARTIALLY_RECEIVED'
          : 'PENDING';

      await tx.order.update({
        where: { id: order.id },
        data: { status: newStatus },
      });

      await tx.activityLog.create({
        data: {
          action: 'ORDER_RECEIVED',
          details: `Received ${totalQty} items from order ${order.orderNumber} via ${referenceNumber}`,
          quantityChange: totalQty,
          userId: (session.user as { id: string }).id,
        },
      });

      return stockIn;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
