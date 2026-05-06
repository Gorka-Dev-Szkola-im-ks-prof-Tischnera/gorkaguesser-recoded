import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  const friendships = await prisma.friendship.findMany({
    where: {
      OR: [
        { requesterId: userId },
        { addresseeId: userId },
      ],
    },
    include: {
      requester: { select: { id: true, username: true, displayName: true, avatarUrl: true, level: true, lastActiveAt: true } },
      addressee: { select: { id: true, username: true, displayName: true, avatarUrl: true, level: true, lastActiveAt: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  const ONLINE_THRESHOLD_MS = 5 * 60 * 1000 // 5 minutes
  const now = Date.now()

  const friends = friendships
    .filter((f) => f.status === 'accepted')
    .map((f) => {
      const u = f.requesterId === userId ? f.addressee : f.requester
      return { ...u, isOnline: u.lastActiveAt ? now - new Date(u.lastActiveAt).getTime() < ONLINE_THRESHOLD_MS : false }
    })

  const pendingIncoming = friendships
    .filter((f) => f.status === 'pending' && f.addresseeId === userId)
    .map((f) => ({ ...f.requester, friendshipId: f.id }))

  return NextResponse.json({ friends, pendingIncoming })
}
