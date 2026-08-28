import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

/**
 * Player lookup — open to guests.
 *
 * The fields returned here (username, display name, avatar, level) are the same
 * ones the public leaderboard already publishes, and /search is a public route,
 * so gating this behind a session only produced an empty results list for
 * logged-out visitors. Banned accounts stay hidden either way.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const q = (searchParams.get('q') ?? '').trim()

  if (q.length < 2) return NextResponse.json([])

  const users = await prisma.user.findMany({
    where: {
      OR: [
        { username: { contains: q, mode: 'insensitive' } },
        { displayName: { contains: q, mode: 'insensitive' } },
      ],
      isBanned: false,
    },
    select: { id: true, username: true, displayName: true, avatarUrl: true, level: true },
    take: 8,
    orderBy: { username: 'asc' },
  })

  return NextResponse.json(users)
}
