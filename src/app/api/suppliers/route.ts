import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';
import { toSupplierDebtRow } from '@/lib/queries/suppliers';

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const mode = new URL(req.url).searchParams.get('mode') ?? 'summary';

    if (mode === 'full') {
      const suppliers = await prisma.supplier.findMany({
        orderBy: { name: 'asc' },
        include: {
          orders: {
            where: { status: { in: ['PENDING', 'PARTIALLY_RECEIVED'] } },
            include: { items: true },
          },
        },
      });

      const result = suppliers.map(({ orders, ...supplier }) => ({
        ...supplier,
        amountOwed: toSupplierDebtRow(supplier, orders).amountOwed,
      }));

      return NextResponse.json(result);
    }

    const suppliers = await prisma.supplier.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        contactPerson: true,
        phone: true,
        email: true,
        address: true,
        balanceOwed: true,
        depositBalance: true,
        createdAt: true,
        updatedAt: true,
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
    });

    const result = suppliers.map(({ orders, ...supplier }) => ({
      id: supplier.id,
      name: supplier.name,
      balanceOwed: supplier.balanceOwed ?? 0,
      depositBalance: supplier.depositBalance ?? 0,
      amountOwed: toSupplierDebtRow(supplier, orders).amountOwed,
    }));

    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { name, contactPerson, phone, email, address, balanceOwed } = body;

    const supplier = await prisma.supplier.create({
      data: {
        name,
        contactPerson,
        phone,
        email,
        address,
        balanceOwed: balanceOwed !== undefined ? Number(balanceOwed) : 0,
      },
    });

    await prisma.activityLog.create({
      data: {
        action: 'SUPPLIER_CREATED',
        details: balanceOwed
          ? `Created supplier: ${name} with opening balance ${Number(balanceOwed)}`
          : `Created supplier: ${name}`,
        userId: (session.user as { id: string }).id,
      },
    });

    return NextResponse.json(supplier, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
