import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user.isAdmin && !session?.user.isModerator) {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  }

  const { id } = await params
  const updated = await prisma.user.update({
    where: { id: parseInt(id) },
    data: { isBanned: false, banReason: null },
  })

  return NextResponse.json({ isBanned: updated.isBanned })
}
