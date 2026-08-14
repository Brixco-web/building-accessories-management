import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';
import { getInventoryValue, getLowStockItems } from '@/lib/queries/inventory';
import {
  getCurrentMonthStart,
  getPreviousMonthRange,
  sumStockInCost,
  sumStockInCostInclusiveEnd,
  sumStockOutAmount,
  sumStockOutAmountInclusiveEnd,
} from '@/lib/queries/sales';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const now = new Date();
    const currentMonthStart = getCurrentMonthStart(now);
    const previousMonthRange = getPreviousMonthRange(now);

    const [
      totalItems,
      totalStockValue,
      lowStockItems,
      totalSuppliers,
      currentMonthStockIn,
      previousMonthStockIn,
      currentMonthSales,
      previousMonthSales,
      recentStockIns,
      recentStockOuts,
    ] = await Promise.all([
      prisma.item.count(),
      getInventoryValue(),
      getLowStockItems(20),
      prisma.supplier.count(),
      sumStockInCost({ start: currentMonthStart, end: new Date(now.getFullYear(), now.getMonth() + 1, 1) }),
      sumStockInCostInclusiveEnd(previousMonthRange),
      sumStockOutAmount({ start: currentMonthStart, end: new Date(now.getFullYear(), now.getMonth() + 1, 1) }),
      sumStockOutAmountInclusiveEnd(previousMonthRange),
      prisma.stockIn.findMany({
        orderBy: { receivedDate: 'desc' },
        take: 5,
        select: {
          id: true,
          referenceNumber: true,
          receivedDate: true,
          totalCost: true,
          notes: true,
          supplier: { select: { id: true, name: true } },
          _count: { select: { items: true } },
        },
      }),
      prisma.stockOut.findMany({
        orderBy: { dispatchedAt: 'desc' },
        take: 5,
        select: {
          id: true,
          quantity: true,
          totalAmount: true,
          profit: true,
          dispatchedAt: true,
          customerReference: true,
          item: { select: { name: true, unit: true } },
        },
      }),
    ]);

    const recentStockInsSummary = recentStockIns.map(({ _count, ...stockIn }) => ({
      ...stockIn,
      itemCount: _count.items,
    }));

    const response = NextResponse.json({
      totalItems,
      totalStockValue,
      lowStockItems,
      totalSuppliers,
      currentMonthStockIn,
      previousMonthStockIn,
      currentMonthSales,
      previousMonthSales,
      recentStockIns: recentStockInsSummary,
      recentStockOuts,
    });
    response.headers.set('Cache-Control', 'private, max-age=30');
    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
