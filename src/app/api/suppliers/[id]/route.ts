import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';
import { computeAmountOwed } from '@/lib/queries/suppliers';
import { parseLimit } from '@/lib/queries/pagination';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const ordersLimit = parseLimit(searchParams, 20, 50);
    const stockInsLimit = parseLimit(searchParams, 20, 50);

    const supplier = await prisma.supplier.findUnique({
      where: { id },
      include: {
        orders: {
          orderBy: { createdAt: 'desc' },
          take: ordersLimit,
          select: {
            id: true,
            orderNumber: true,
            orderDate: true,
            expectedDate: true,
            status: true,
            notes: true,
            totalCost: true,
            items: {
              select: {
                id: true,
                quantityOrdered: true,
                quantityReceived: true,
                unitCost: true,
                totalCost: true,
                item: { select: { id: true, name: true, unit: true } },
              },
            },
            createdBy: { select: { fullName: true } },
          },
        },
        stockIns: {
          orderBy: { receivedDate: 'desc' },
          take: stockInsLimit,
          select: {
            id: true,
            referenceNumber: true,
            receivedDate: true,
            totalCost: true,
            notes: true,
            items: {
              select: {
                id: true,
                quantity: true,
                unitCost: true,
                totalCost: true,
                item: { select: { id: true, name: true, unit: true } },
              },
            },
            createdBy: { select: { fullName: true } },
          },
        },
        items: { select: { id: true, name: true, quantity: true, unit: true, costPrice: true } },
        deposits: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: { id: true, amount: true, notes: true, createdAt: true },
        },
        _count: { select: { orders: true, stockIns: true, items: true } },
      },
    });

    if (!supplier) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const pendingOrders = await prisma.order.findMany({
      where: {
        supplierId: id,
        status: { in: ['PENDING', 'PARTIALLY_RECEIVED'] },
      },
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
    });

    const amountOwed = computeAmountOwed(supplier.balanceOwed ?? 0, pendingOrders);
    const totalPurchasedAgg = await prisma.stockIn.aggregate({
      where: { supplierId: id },
      _sum: { totalCost: true },
    });
    const totalPurchased = totalPurchasedAgg._sum.totalCost ?? 0;

    const paymentLogs = await prisma.activityLog.findMany({
      where: {
        action: 'SUPPLIER_PAYMENT' as const,
        details: { contains: supplier.name },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        details: true,
        createdAt: true,
        user: { select: { fullName: true } },
      },
    }).catch(() => [] as Awaited<ReturnType<typeof prisma.activityLog.findMany>>);

    const activity = [
      ...paymentLogs.map(p => {
        const match = p.details.match(/GH₵ ([\d,.]+)/);
        const paid = match ? parseFloat(match[1].replace(/,/g, '')) : 0;
        return {
          id: p.id,
          type: 'PAYMENT' as const,
          action: 'SUPPLIER_PAYMENT',
          title: 'Debt Payment',
          details: p.details,
          amount: paid,
          date: p.createdAt.toISOString(),
          status: 'PAID',
        };
      }),
      ...supplier.orders.map(o => ({
        id: o.id,
        type: 'ORDER' as const,
        action: o.status === 'CANCELLED' ? 'ORDER_CANCELLED' : o.status === 'RECEIVED' ? 'ORDER_RECEIVED' : 'ORDER_CREATED',
        title: `Order ${o.orderNumber}`,
        details: `${o.items.length} line(s) · ${o.status.replace(/_/g, ' ')}`,
        amount: o.totalCost,
        date: o.orderDate,
        status: o.status,
      })),
      ...supplier.stockIns.map(si => ({
        id: si.id,
        type: 'STOCK_IN' as const,
        action: 'STOCK_IN',
        title: `Delivery ${si.referenceNumber}`,
        details: si.notes || `${si.items.length} item(s) received`,
        amount: si.totalCost,
        date: si.receivedDate,
        status: 'RECEIVED',
      })),
      ...supplier.deposits.map(d => ({
        id: d.id,
        type: 'DEPOSIT' as const,
        action: 'SUPPLIER_DEPOSIT',
        title: 'Deposit for future goods',
        details: d.notes || 'Prepaid — they hold this for upcoming stock',
        amount: d.amount,
        date: d.createdAt.toISOString(),
        status: 'HELD',
      })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const { orders, stockIns, items, deposits, _count, ...info } = supplier;

    return NextResponse.json({
      ...info,
      amountOwed,
      totalPurchased,
      openOrders: orders.filter(o => o.status === 'PENDING' || o.status === 'PARTIALLY_RECEIVED').length,
      counts: _count,
      linkedItems: items,
      orders,
      stockIns,
      deposits,
      activity,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if ((session.user as any).role !== 'OWNER') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json();
    const { name, contactPerson, phone, email, address, balanceOwed } = body;

    const supplier = await prisma.supplier.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(contactPerson !== undefined && { contactPerson }),
        ...(phone !== undefined && { phone }),
        ...(email !== undefined && { email }),
        ...(address !== undefined && { address }),
        ...(balanceOwed !== undefined && { balanceOwed: Number(balanceOwed) }),
      },
    });

    await prisma.activityLog.create({
      data: {
        action: 'SUPPLIER_EDITED',
        details: `Updated supplier: ${supplier.name}`,
        userId: (session.user as any).id
      }
    });

    return NextResponse.json(supplier);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if ((session.user as any).role !== 'OWNER') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const supplier = await prisma.supplier.delete({
      where: { id }
    });

    await prisma.activityLog.create({
      data: {
        action: 'SUPPLIER_DELETED',
        details: `Deleted supplier: ${supplier.name}`,
        userId: (session.user as any).id
      }
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
