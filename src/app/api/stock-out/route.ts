import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const records = await prisma.stockOut.findMany({
      orderBy: { dispatchedAt: 'desc' },
      include: {
        item: true,
        createdBy: true
      }
    });
    return NextResponse.json(records);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { itemId, quantity, sellingPrice: customSellingPrice, costPrice: customCostPrice, customerReference, notes, dispatchedAt } = body;

    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.item.findUnique({ where: { id: itemId } });
      if (!item) throw new Error('Item not found');
      if (item.quantity < Number(quantity)) throw new Error('Not enough stock');

      const finalSellingPrice = customSellingPrice !== undefined ? Number(customSellingPrice) : item.sellingPrice;
      const finalCostPrice = customCostPrice !== undefined ? Number(customCostPrice) : item.costPrice;
      const totalAmount = finalSellingPrice * Number(quantity);
      const profit = (finalSellingPrice - finalCostPrice) * Number(quantity);

      const stockOut = await tx.stockOut.create({
        data: {
          itemId,
          quantity: Number(quantity),
          sellingPrice: finalSellingPrice,
          costPrice: finalCostPrice,
          totalAmount,
          profit,
          customerReference,
          notes,
          dispatchedAt: dispatchedAt ? new Date(dispatchedAt) : new Date(),
          createdByUserId: (session.user as any).id
        }
      });

      await tx.item.update({
        where: { id: itemId },
        data: { quantity: { decrement: Number(quantity) } }
      });

      await tx.activityLog.create({
        data: {
          action: 'STOCK_OUT',
          details: `Dispatched ${quantity} of ${item.name} (Selling: GH₵${finalSellingPrice}, Market: GH₵${finalCostPrice}, Profit: GH₵${profit})`,
          quantityChange: -Number(quantity),
          userId: (session.user as any).id
        }
      });

      return stockOut;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: any) {
    if (err.message === 'Not enough stock') {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
