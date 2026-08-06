import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

function computeOrderDebt(
  orders: { status: string; items: { quantityOrdered: number; quantityReceived: number; unitCost: number }[] }[]
) {
  return orders
    .filter(o => o.status === 'PENDING' || o.status === 'PARTIALLY_RECEIVED')
    .reduce((sum, order) => {
      const remaining = order.items.reduce(
        (s, line) => s + (line.quantityOrdered - line.quantityReceived) * line.unitCost,
        0
      );
      return sum + remaining;
    }, 0);
}

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if ((session.user as { role: string }).role !== 'OWNER') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const month = parseInt(searchParams.get('month') || String(new Date().getMonth() + 1));
    const year = parseInt(searchParams.get('year') || String(new Date().getFullYear()));

    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 1);

    const [stockIns, stockOuts, items, pendingOrders, suppliers] = await Promise.all([
      prisma.stockIn.findMany({ where: { receivedDate: { gte: start, lt: end } } }),
      prisma.stockOut.findMany({ where: { dispatchedAt: { gte: start, lt: end } } }),
      prisma.item.findMany(),
      prisma.order.findMany({
        where: { status: { in: ['PENDING', 'PARTIALLY_RECEIVED'] } },
        include: { items: true },
      }),
      prisma.supplier.findMany({
        orderBy: { name: 'asc' },
        include: {
          orders: {
            where: { status: { in: ['PENDING', 'PARTIALLY_RECEIVED'] } },
            include: { items: true },
          },
        },
      }),
    ]);

    const totalRevenue = stockOuts.reduce((s, r) => s + r.totalAmount, 0);
    const totalCommission = stockOuts.reduce((s, r) => s + r.profit, 0);
    const totalStockReceived = stockIns.reduce((s, r) => s + r.totalCost, 0);
    const inventoryValue = items.reduce((s, i) => s + i.quantity * i.costPrice, 0);
    const pendingOrderValue = pendingOrders.reduce((s, o) => {
      const remaining = o.items.reduce(
        (sum, line) => sum + (line.quantityOrdered - line.quantityReceived) * line.unitCost,
        0
      );
      return s + remaining;
    }, 0);
    const pendingOrderCount = pendingOrders.length;
    const grossMarginPct = totalRevenue > 0 ? (totalCommission / totalRevenue) * 100 : 0;

    const supplierDebts = suppliers.map(({ orders, ...supplier }) => {
      const orderDebt = computeOrderDebt(orders);
      const amountOwed = Math.max(0, (supplier.balanceOwed ?? 0) + orderDebt);
      return {
        id: supplier.id,
        name: supplier.name,
        balanceOwed: supplier.balanceOwed ?? 0,
        orderDebt,
        amountOwed,
      };
    });

    const totalOutstandingDebt = supplierDebts.reduce((s, sup) => s + sup.amountOwed, 0);
    const suppliersWithDebt = supplierDebts.filter(s => s.amountOwed > 0);

    return NextResponse.json({
      month,
      year,
      totalRevenue,
      totalCommission,
      totalStockReceived,
      inventoryValue,
      pendingOrderValue,
      pendingOrderCount,
      grossMarginPct,
      netCashFlow: totalRevenue - totalStockReceived,
      totalOutstandingDebt,
      suppliersWithDebt,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
