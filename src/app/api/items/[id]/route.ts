import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if ((session.user as any).role !== 'OWNER') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json();
    const oldItem = await prisma.item.findUnique({ where: { id } });
    if (!oldItem) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const updatedItem = await prisma.item.update({
      where: { id },
      data: {
        ...body,
        costPrice: body.costPrice !== undefined ? Number(body.costPrice) : undefined,
        sellingPrice: body.sellingPrice !== undefined ? Number(body.sellingPrice) : undefined,
        quantity: body.quantity !== undefined ? Number(body.quantity) : undefined,
        minThreshold: body.minThreshold !== undefined ? Number(body.minThreshold) : undefined,
      }
    });

    let action: any = 'ITEM_EDITED';
    if (oldItem.costPrice !== updatedItem.costPrice || oldItem.sellingPrice !== updatedItem.sellingPrice) {
      action = 'PRICE_CHANGED';
    }

    await prisma.activityLog.create({
      data: {
        action,
        details: `Updated item: ${updatedItem.name}`,
        userId: (session.user as any).id
      }
    });

    return NextResponse.json(updatedItem);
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

    const item = await prisma.item.delete({
      where: { id }
    });

    await prisma.activityLog.create({
      data: {
        action: 'ITEM_DELETED',
        details: `Deleted item: ${item.name}`,
        userId: (session.user as any).id
      }
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
