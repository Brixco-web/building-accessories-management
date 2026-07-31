import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if ((session.user as any).role !== 'OWNER') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json();
    const { password, ...otherData } = body;

    const dataToUpdate: any = { ...otherData };
    if (password) {
      dataToUpdate.passwordHash = await bcrypt.hash(password, 12);
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: dataToUpdate,
      select: {
        id: true,
        username: true,
        fullName: true,
        email: true,
        role: true,
        createdAt: true
      }
    });

    await prisma.activityLog.create({
      data: {
        action: 'USER_CREATED',
        details: `Updated user: ${updatedUser.username}`,
        userId: (session.user as any).id
      }
    });

    return NextResponse.json(updatedUser);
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

    const user = await prisma.user.delete({
      where: { id }
    });

    await prisma.activityLog.create({
      data: {
        action: 'USER_DELETED',
        details: `Deleted user: ${user.username}`,
        userId: (session.user as any).id
      }
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
