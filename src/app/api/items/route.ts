import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const mode = new URL(req.url).searchParams.get('mode');

    if (mode === 'picker') {
      const items = await prisma.item.findMany({
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          quantity: true,
          unit: true,
          costPrice: true,
          sellingPrice: true,
        },
      });
      return NextResponse.json(items);
    }

    const items = await prisma.item.findMany({
      orderBy: { name: 'asc' },
      include: { category: true, supplier: true },
    });
    return NextResponse.json(items);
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
    const { name, categoryId, supplierId, unit, costPrice, sellingPrice, quantity, minThreshold, location } = body;

    const item = await prisma.item.create({
      data: {
        name,
        categoryId,
        supplierId: supplierId || null,
        unit,
        costPrice: Number(costPrice),
        sellingPrice: Number(sellingPrice),
        quantity: Number(quantity),
        minThreshold: Number(minThreshold),
        location,
      },
    });

    await prisma.activityLog.create({
      data: {
        action: 'ITEM_CREATED',
        details: `Created item: ${name}`,
        userId: session.user.id,
      },
    });

    return NextResponse.json(item, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
