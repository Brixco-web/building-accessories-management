import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { STAFF_DEFAULT_PASSWORD } from '@/lib/passwords';

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (session.user.role !== 'OWNER') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    if (id === session.user.id) {
      return NextResponse.json({ error: 'Use Settings to change your own password' }, { status: 400 });
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    if (target.role !== 'STAFF') {
      return NextResponse.json({ error: 'Only staff passwords can be reset to the default' }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(STAFF_DEFAULT_PASSWORD, 12);

    await prisma.user.update({
      where: { id },
      data: {
        passwordHash,
        mustChangePassword: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        action: 'USER_CREATED',
        details: `Reset password for ${target.username} to default — must change on next login`,
        userId: session.user.id,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Password reset to "${STAFF_DEFAULT_PASSWORD}". ${target.fullName} must change it on next login.`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
