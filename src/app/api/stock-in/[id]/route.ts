import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if ((session.user as any).role !== 'OWNER') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    await prisma.$transaction(async (tx) => {
      const stockIn = await tx.stockIn.findUnique({
        where: { id },
        include: { items: true }
      });

      if (!stockIn) throw new Error('StockIn not found');

      for (const item of stockIn.items) {
        await tx.item.update({
          where: { id: item.itemId },
          data: { quantity: { decrement: item.quantity } }
        });
      }

      await tx.stockIn.delete({
        where: { id }
      });

      await tx.activityLog.create({
        data: {
          action: 'STOCK_IN_DELETED',
          details: `Deleted StockIn: ${stockIn.referenceNumber}`,
          userId: (session.user as any).id
        }
      });
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
