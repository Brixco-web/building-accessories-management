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
    
    const supplier = await prisma.supplier.update({
      where: { id },
      data: body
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
