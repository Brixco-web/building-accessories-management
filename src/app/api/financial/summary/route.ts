import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';
import { getInventoryValue } from '@/lib/queries/inventory';
import { getMonthRange } from '@/lib/queries/sales';
import { toSupplierDebtRow } from '@/lib/queries/suppliers';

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
    const range = getMonthRange(year, month);

    const [
      stockInAgg,
      stockOutAgg,
      inventoryValue,
      pendingOrders,
      suppliers,
      otherExpenses,
      suppliersWithDeposits,
    ] = await Promise.all([
      prisma.stockIn.aggregate({
        where: { receivedDate: { gte: range.start, lt: range.end } },
        _sum: { totalCost: true },
      }),
      prisma.stockOut.aggregate({
        where: { dispatchedAt: { gte: range.start, lt: range.end } },
        _sum: { totalAmount: true, profit: true },
      }),
      getInventoryValue(),
      prisma.order.findMany({
        where: { status: { in: ['PENDING', 'PARTIALLY_RECEIVED'] } },
        select: {
          id: true,
          supplierId: true,
          items: {
            select: {
              quantityOrdered: true,
              quantityReceived: true,
              unitCost: true,
            },
          },
        },
      }),
      prisma.supplier.findMany({
        where: {
          OR: [
            { balanceOwed: { gt: 0 } },
            { orders: { some: { status: { in: ['PENDING', 'PARTIALLY_RECEIVED'] } } } }
          ]
        },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          balanceOwed: true,
          orders: {
            where: { status: { in: ['PENDING', 'PARTIALLY_RECEIVED'] } },
            select: {
              status: true,
              items: {
                select: {
                  quantityOrdered: true,
                  quantityReceived: true,
                  unitCost: true,
                },
              },
            },
          },
        },
      }),
      prisma.otherExpense.findMany({
        where: { expenseDate: { gte: range.start, lt: range.end } },
        orderBy: { expenseDate: 'desc' },
        select: {
          id: true,
          label: true,
          amount: true,
          notes: true,
          expenseDate: true,
          createdBy: { select: { fullName: true } },
        },
      }),
      prisma.supplier.findMany({
        where: { depositBalance: { gt: 0 } },
        orderBy: { depositBalance: 'desc' },
        select: { id: true, name: true, depositBalance: true },
      }),
    ]);

    const totalRevenue = stockOutAgg._sum.totalAmount ?? 0;
    const totalCommission = stockOutAgg._sum.profit ?? 0;
    const totalStockReceived = stockInAgg._sum.totalCost ?? 0;
    const pendingOrderValue = pendingOrders.reduce((s, o) => {
      const remaining = o.items.reduce(
        (sum, line) => sum + (line.quantityOrdered - line.quantityReceived) * line.unitCost,
        0
      );
      return s + remaining;
    }, 0);
    const pendingOrderCount = pendingOrders.length;
    const grossMarginPct = totalRevenue > 0 ? (totalCommission / totalRevenue) * 100 : 0;

    const supplierDebts = suppliers.map(({ orders, ...supplier }) => toSupplierDebtRow(supplier, orders));
    const totalOutstandingDebt = supplierDebts.reduce((s, sup) => s + sup.amountOwed, 0);
    const suppliersWithDebt = supplierDebts.filter(s => s.amountOwed > 0);
    const totalOtherExpenses = otherExpenses.reduce((s, e) => s + e.amount, 0);

    const owingCustomers = await prisma.customer.findMany({
      where: { balanceOwed: { gt: 0 } },
      orderBy: { balanceOwed: 'desc' },
      select: { id: true, name: true, phone: true, balanceOwed: true },
    });
    const totalCustomerDebt = owingCustomers.reduce((s, c) => s + c.balanceOwed, 0);

    return NextResponse.json({
      month,
      year,
      totalRevenue,
      totalCommission,
      totalStockReceived,
      totalOtherExpenses,
      otherExpenses,
      inventoryValue,
      pendingOrderValue,
      pendingOrderCount,
      grossMarginPct,
      netCashFlow: totalRevenue - totalStockReceived - totalOtherExpenses,
      totalOutstandingDebt,
      suppliersWithDebt,
      totalCustomerDebt,
      customersWithDebt: owingCustomers,
      totalSupplierDeposits: suppliersWithDeposits.reduce((s, c) => s + c.depositBalance, 0),
      suppliersWithDeposits,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
