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
      const stockOut = await tx.stockOut.findUnique({ where: { id } });
      if (!stockOut) throw new Error('StockOut not found');

      await tx.item.update({
        where: { id: stockOut.itemId },
        data: { quantity: { increment: stockOut.quantity } }
      });

      await tx.stockOut.delete({
        where: { id }
      });

      if (stockOut.saleReference) {
        const remaining = await tx.stockOut.count({
          where: { saleReference: stockOut.saleReference },
        });
        if (remaining === 0) {
          const credit = await tx.customerCredit.findUnique({
            where: { saleReference: stockOut.saleReference },
          });
          if (credit && credit.amountOwed > 0) {
            await tx.customer.update({
              where: { id: credit.customerId },
              data: { balanceOwed: { decrement: credit.amountOwed } },
            });
          }
          if (credit) {
            await tx.customerCredit.delete({ where: { id: credit.id } });
          }
        }
      }

      await tx.activityLog.create({
        data: {
          action: 'STOCK_OUT_DELETED',
          details: `Deleted StockOut of ${stockOut.quantity} items`,
          userId: (session.user as any).id
        }
      });
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
