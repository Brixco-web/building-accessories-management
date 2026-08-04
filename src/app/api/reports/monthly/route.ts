import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if ((session.user as any).role !== 'OWNER') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const url = new URL(req.url);
    const month = url.searchParams.get('month');
    const year = url.searchParams.get('year');

    if (!month || !year) return NextResponse.json({ error: 'Missing month or year' }, { status: 400 });

    const startDate = new Date(parseInt(year), parseInt(month) - 1, 1);
    const endDate = new Date(parseInt(year), parseInt(month), 0, 23, 59, 59, 999);

    const stockIns = await prisma.stockIn.findMany({
      where: {
        receivedDate: {
          gte: startDate,
          lte: endDate
        }
      },
      include: {
        items: {
          include: { item: true }
        }
      }
    });

    const stockOuts = await prisma.stockOut.findMany({
      where: {
        dispatchedAt: {
          gte: startDate,
          lte: endDate
        }
      },
      include: { item: true }
    });

    let totalStockReceivedQty = 0;
    let totalStockReceivedValue = 0;
    let totalSalesQty = 0;
    let totalSalesValue = 0;

    const itemMap = new Map<string, {
      itemName: string;
      unit: string;
      stockInQty: number;
      stockInValue: number;
      soldQty: number;
      salesValue: number;
    }>();

    for (const si of stockIns) {
      for (const sii of si.items) {
        totalStockReceivedQty += sii.quantity;
        totalStockReceivedValue += sii.totalCost;
        
        if (!itemMap.has(sii.itemId)) {
          itemMap.set(sii.itemId, {
            itemName: sii.item.name,
            unit: sii.item.unit,
            stockInQty: 0,
            stockInValue: 0,
            soldQty: 0,
            salesValue: 0
          });
        }
        
        const entry = itemMap.get(sii.itemId)!;
        entry.stockInQty += sii.quantity;
        entry.stockInValue += sii.totalCost;
      }
    }

    for (const so of stockOuts) {
      totalSalesQty += so.quantity;
      totalSalesValue += so.totalAmount;
      
      if (!itemMap.has(so.itemId)) {
        itemMap.set(so.itemId, {
          itemName: so.item.name,
          unit: so.item.unit,
          stockInQty: 0,
          stockInValue: 0,
          soldQty: 0,
          salesValue: 0
        });
      }
      
      const entry = itemMap.get(so.itemId)!;
      entry.soldQty += so.quantity;
      entry.salesValue += so.totalAmount;
    }

    const netInventoryChange = totalStockReceivedValue - totalSalesValue;
    const breakdown = Array.from(itemMap.values());

    return NextResponse.json({
      month: parseInt(month),
      year: parseInt(year),
      totalStockReceivedQty,
      totalStockReceivedValue,
      totalSalesQty,
      totalSalesValue,
      netInventoryChange,
      breakdown
    });

  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
