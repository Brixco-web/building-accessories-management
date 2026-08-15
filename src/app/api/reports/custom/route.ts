import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';
import { getInventoryValue } from '@/lib/queries/inventory';
import { toSupplierDebtRow } from '@/lib/queries/suppliers';

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if ((session.user as { role: string }).role !== 'OWNER') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const monthStr = searchParams.get('month');
    const yearStr = searchParams.get('year');
    const startDateStr = searchParams.get('startDate');
    const endDateStr = searchParams.get('endDate');
    const allTime = searchParams.get('allTime') === 'true';

    let startDate: Date | undefined;
    let endDate: Date | undefined;
    let periodLabel = '';

    const MONTHS = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    if (allTime) {
      periodLabel = 'All-Time';
    } else if (startDateStr && endDateStr) {
      startDate = new Date(startDateStr);
      endDate = new Date(endDateStr);
      endDate.setHours(23, 59, 59, 999);
      periodLabel = `${new Date(startDateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} - ${new Date(endDateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`;
    } else if (monthStr && yearStr) {
      const m = parseInt(monthStr);
      const y = parseInt(yearStr);
      startDate = new Date(y, m - 1, 1);
      endDate = new Date(y, m, 0, 23, 59, 59, 999);
      periodLabel = `${MONTHS[m - 1]} ${y}`;
    } else {
      const now = new Date();
      const m = now.getMonth() + 1;
      const y = now.getFullYear();
      startDate = new Date(y, m - 1, 1);
      endDate = new Date(y, m, 0, 23, 59, 59, 999);
      periodLabel = `${MONTHS[m - 1]} ${y}`;
    }

    const dateFilter = (startDate && endDate) ? { gte: startDate, lte: endDate } : undefined;

    const [
      stockIns,
      stockOuts,
      inventoryValue,
      suppliers,
    ] = await Promise.all([
      prisma.stockIn.findMany({
        where: dateFilter ? { receivedDate: dateFilter } : undefined,
        select: {
          totalCost: true,
          items: {
            select: {
              itemId: true,
              quantity: true,
              totalCost: true,
              item: { select: { name: true, unit: true } },
            },
          },
        },
      }),
      prisma.stockOut.findMany({
        where: dateFilter ? { dispatchedAt: dateFilter } : undefined,
        select: {
          itemId: true,
          quantity: true,
          totalAmount: true,
          profit: true,
          item: { select: { name: true, unit: true } },
        },
      }),
      getInventoryValue(),
      prisma.supplier.findMany({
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
    ]);

    let totalStockReceived = 0;
    let totalRevenue = 0;
    let totalCommission = 0;

    const itemMap = new Map<
      string,
      {
        itemName: string;
        unit: string;
        stockInQty: number;
        stockInValue: number;
        soldQty: number;
        salesValue: number;
      }
    >();

    for (const si of stockIns) {
      totalStockReceived += si.totalCost;
      for (const sii of si.items) {
        if (!itemMap.has(sii.itemId)) {
          itemMap.set(sii.itemId, {
            itemName: sii.item.name,
            unit: sii.item.unit,
            stockInQty: 0,
            stockInValue: 0,
            soldQty: 0,
            salesValue: 0,
          });
        }

        const entry = itemMap.get(sii.itemId)!;
        entry.stockInQty += sii.quantity;
        entry.stockInValue += sii.totalCost;
      }
    }

    for (const so of stockOuts) {
      totalRevenue += so.totalAmount;
      totalCommission += (so.profit ?? 0);

      if (!itemMap.has(so.itemId)) {
        itemMap.set(so.itemId, {
          itemName: so.item.name,
          unit: so.item.unit,
          stockInQty: 0,
          stockInValue: 0,
          soldQty: 0,
          salesValue: 0,
        });
      }

      const entry = itemMap.get(so.itemId)!;
      entry.soldQty += so.quantity;
      entry.salesValue += so.totalAmount;
    }

    const supplierDebts = suppliers.map(({ orders, ...supplier }) => toSupplierDebtRow(supplier, orders));
    const totalOutstandingDebt = supplierDebts.reduce((s, sup) => s + sup.amountOwed, 0);
    const suppliersWithDebt = supplierDebts
      .filter(s => s.amountOwed > 0)
      .map(s => ({ name: s.name, amountOwed: s.amountOwed }));

    const breakdown = Array.from(itemMap.values());

    return NextResponse.json({
      periodLabel,
      totalRevenue,
      totalCommission,
      totalStockReceived,
      inventoryValue,
      netCashFlow: totalRevenue - totalStockReceived,
      totalOutstandingDebt,
      suppliersWithDebt,
      breakdown,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
