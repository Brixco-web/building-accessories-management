import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const totalItems = await prisma.item.count();
    
    const items = await prisma.item.findMany();
    const totalStockValue = items.reduce((sum, item) => sum + (item.quantity * item.costPrice), 0);
    
    const lowStockItems = items
      .filter((item) => item.quantity <= item.minThreshold)
      .map(({ id, name, quantity, minThreshold, unit }) => ({
        id,
        name,
        quantity,
        minThreshold,
        unit,
      }));
    
    const totalSuppliers = await prisma.supplier.count();

    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const previousMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

    // Use totalCost (not totalAmount) for StockIn
    const currentMonthStockIns = await prisma.stockIn.findMany({
      where: { receivedDate: { gte: currentMonthStart } }
    });
    const currentMonthStockIn = currentMonthStockIns.reduce((sum, s) => sum + s.totalCost, 0);

    const prevMonthStockIns = await prisma.stockIn.findMany({
      where: { receivedDate: { gte: previousMonthStart, lte: previousMonthEnd } }
    });
    const previousMonthStockIn = prevMonthStockIns.reduce((sum, s) => sum + s.totalCost, 0);

    const currentMonthStockOuts = await prisma.stockOut.findMany({
      where: { dispatchedAt: { gte: currentMonthStart } }
    });
    const currentMonthSales = currentMonthStockOuts.reduce((sum, s) => sum + s.totalAmount, 0);

    const prevMonthStockOuts = await prisma.stockOut.findMany({
      where: { dispatchedAt: { gte: previousMonthStart, lte: previousMonthEnd } }
    });
    const previousMonthSales = prevMonthStockOuts.reduce((sum, s) => sum + s.totalAmount, 0);

    const recentStockIns = await prisma.stockIn.findMany({
      orderBy: { receivedDate: 'desc' },
      take: 5,
      include: {
        supplier: true,
        _count: { select: { items: true } },
      },
    });

    const recentStockInsSummary = recentStockIns.map(({ _count, ...stockIn }) => ({
      ...stockIn,
      itemCount: _count.items,
    }));

    const recentStockOuts = await prisma.stockOut.findMany({
      orderBy: { dispatchedAt: 'desc' },
      take: 5,
      include: {
        item: { select: { name: true, unit: true } }
      }
    });

    return NextResponse.json({
      totalItems,
      totalStockValue,
      lowStockItems,
      totalSuppliers,
      currentMonthStockIn,
      previousMonthStockIn,
      currentMonthSales,
      previousMonthSales,
      recentStockIns: recentStockInsSummary,
      recentStockOuts
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
