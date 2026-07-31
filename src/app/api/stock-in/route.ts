import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const records = await prisma.stockIn.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        supplier: true,
        items: {
          include: {
            item: true
          }
        },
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
    const { referenceNumber, supplierId, notes, items, receivedDate } = body;

    const result = await prisma.$transaction(async (tx) => {
      let totalCost = 0;
      let totalQty = 0;

      for (const i of items) {
        totalCost += Number(i.quantity) * Number(i.unitCost);
        totalQty += Number(i.quantity);
      }

      const stockIn = await tx.stockIn.create({
        data: {
          referenceNumber,
          supplierId,
          notes,
          totalCost,
          receivedDate: receivedDate ? new Date(receivedDate) : undefined,
          createdByUserId: (session.user as any).id,
          items: {
            create: items.map((i: any) => ({
              itemId: i.itemId,
              quantity: Number(i.quantity),
              unitCost: Number(i.unitCost),
              totalCost: Number(i.quantity) * Number(i.unitCost)
            }))
          }
        },
        include: { supplier: true }
      });

      for (const i of items) {
        await tx.item.update({
          where: { id: i.itemId },
          data: { quantity: { increment: Number(i.quantity) } }
        });
      }

      await tx.activityLog.create({
        data: {
          action: 'STOCK_IN',
          details: `Received ${totalQty} items via Invoice ${referenceNumber} from ${stockIn.supplier.name}`,
          quantityChange: totalQty,
          userId: (session.user as any).id
        }
      });

      return stockIn;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
