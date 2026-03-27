import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user.isAdmin && !session?.user.isModerator) {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  }

  const { id } = await params
  const { reason } = await req.json()
  if (!reason?.trim()) return NextResponse.json({ error: 'Podaj powód' }, { status: 400 })

  const userId = parseInt(id)
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { isBanned: true, banReason: reason },
  })

  await createNotification(userId, 'ban', 'Twoje konto zostało zablokowane', `Powód: ${reason}`)

  return NextResponse.json({ isBanned: updated.isBanned, banReason: updated.banReason })
}
