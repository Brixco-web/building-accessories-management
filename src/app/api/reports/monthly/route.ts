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
        createdAt: {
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

    let totalStockInValue = 0;
    let totalStockOutValue = 0;
    const itemMap = new Map();

    for (const si of stockIns) {
      for (const sii of si.items) {
        totalStockInValue += (sii.quantity * sii.unitCost);
        
        if (!itemMap.has(sii.itemId)) {
          itemMap.set(sii.itemId, {
            itemName: sii.item.name,
            unit: sii.item.unit,
            totalStockInQty: 0,
            totalStockInCost: 0,
            totalStockOutQty: 0,
            totalStockOutAmount: 0
          });
        }
        
        const i = itemMap.get(sii.itemId);
        i.totalStockInQty += sii.quantity;
        i.totalStockInCost += (sii.quantity * sii.unitCost);
      }
    }

    for (const so of stockOuts) {
      totalStockOutValue += so.totalAmount;
      
      if (!itemMap.has(so.itemId)) {
        itemMap.set(so.itemId, {
          itemName: so.item.name,
          unit: so.item.unit,
          totalStockInQty: 0,
          totalStockInCost: 0,
          totalStockOutQty: 0,
          totalStockOutAmount: 0
        });
      }
      
      const i = itemMap.get(so.itemId);
      i.totalStockOutQty += so.quantity;
      i.totalStockOutAmount += so.totalAmount;
    }

    return NextResponse.json({
      month: parseInt(month),
      year: parseInt(year),
      totalStockInValue,
      totalStockOutValue,
      items: Array.from(itemMap.values())
    });

  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
