import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

type SaleLineInput = {
  itemId: string;
  quantity: number;
  sellingPrice?: number;
  costPrice?: number;
};

async function processSaleLine(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  line: SaleLineInput,
  shared: { customerReference?: string; notes?: string; dispatchedAt?: string },
  userId: string
) {
  const item = await tx.item.findUnique({ where: { id: line.itemId } });
  if (!item) throw new Error(`Item not found: ${line.itemId}`);
  if (item.quantity < Number(line.quantity)) {
    throw new Error(`Not enough stock for ${item.name} (available: ${item.quantity})`);
  }

  const finalSellingPrice =
    line.sellingPrice !== undefined ? Number(line.sellingPrice) : item.sellingPrice;
  const finalCostPrice = line.costPrice !== undefined ? Number(line.costPrice) : item.costPrice;
  const totalAmount = finalSellingPrice * Number(line.quantity);
  const profit = (finalSellingPrice - finalCostPrice) * Number(line.quantity);

  const stockOut = await tx.stockOut.create({
    data: {
      itemId: line.itemId,
      quantity: Number(line.quantity),
      sellingPrice: finalSellingPrice,
      costPrice: finalCostPrice,
      totalAmount,
      profit,
      customerReference: shared.customerReference,
      notes: shared.notes,
      dispatchedAt: shared.dispatchedAt ? new Date(shared.dispatchedAt) : new Date(),
      createdByUserId: userId,
    },
  });

  await tx.item.update({
    where: { id: line.itemId },
    data: { quantity: { decrement: Number(line.quantity) } },
  });

  await tx.activityLog.create({
    data: {
      action: 'STOCK_OUT',
      details: `Dispatched ${line.quantity} of ${item.name} (Selling: GH₵${finalSellingPrice}, Market: GH₵${finalCostPrice}, Profit: GH₵${profit})`,
      quantityChange: -Number(line.quantity),
      userId,
    },
  });

  return stockOut;
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const records = await prisma.stockOut.findMany({
      orderBy: { dispatchedAt: 'desc' },
      include: {
        item: true,
        createdBy: true,
      },
    });
    return NextResponse.json(records);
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
    const { items, itemId, quantity, sellingPrice, costPrice, customerReference, notes, dispatchedAt } =
      body;
    const userId = (session.user as { id: string }).id;

    const shared = { customerReference, notes, dispatchedAt };

    if (items?.length) {
      const result = await prisma.$transaction(async (tx) => {
        const created = [];
        for (const line of items as SaleLineInput[]) {
          if (!line.itemId || Number(line.quantity) <= 0) {
            throw new Error('Each line must have an item and quantity greater than 0');
          }
          created.push(await processSaleLine(tx, line, shared, userId));
        }
        return created;
      });

      return NextResponse.json(result, { status: 201 });
    }

    if (!itemId || Number(quantity) <= 0) {
      return NextResponse.json({ error: 'Item and quantity required' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) =>
      processSaleLine(
        tx,
        { itemId, quantity: Number(quantity), sellingPrice, costPrice },
        shared,
        userId
      )
    );

    return NextResponse.json(result, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    const status =
      message.includes('Not enough stock') || message.includes('Each line must') ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
