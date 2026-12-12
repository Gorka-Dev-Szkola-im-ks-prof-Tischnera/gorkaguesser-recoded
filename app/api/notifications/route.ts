import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { loadPlayerCards } from '@/lib/cosmetics'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const userId = parseInt(session.user.id)

  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.notification.count({ where: { userId, read: false } }),
  ])

  /* Who did it, for the notifications that are about another player (a
     friend request, a gift): their chip, in one query for the whole list. */
  const actors = await loadPlayerCards(notifications.map((n) => n.actorId))
  const withActor = notifications.map((n) => {
    const a = n.actorId != null ? actors.get(n.actorId) : undefined
    return {
      ...n,
      actor: a ? { username: a.username, displayName: a.displayName, avatarUrl: a.avatarUrl, cosmetics: a.cosmetics } : null,
    }
  })

  return NextResponse.json({ notifications: withActor, unreadCount })
}

export async function DELETE() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const userId = parseInt(session.user.id)
  await prisma.notification.deleteMany({ where: { userId } })
  return NextResponse.json({ ok: true })
}
