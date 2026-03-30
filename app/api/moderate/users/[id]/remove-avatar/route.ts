import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.isAdmin && !session?.user?.isModerator) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params
  const userId = parseInt(id)

  await prisma.user.update({ where: { id: userId }, data: { avatarUrl: null } })

  await createNotification(
    userId,
    'content_removed',
    'Treść usunięta',
    'Moderator usunął Twój avatar za naruszenie regulaminu',
    '/profile',
  )

  return NextResponse.json({ ok: true })
}
