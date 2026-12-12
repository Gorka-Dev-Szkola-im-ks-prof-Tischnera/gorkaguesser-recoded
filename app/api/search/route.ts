import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { blockedEitherWay } from '@/lib/friends'
import { withCosmetics } from '@/lib/cosmetics'
import { normalisePlayerQuery, playerSearchWhere } from '@/lib/playerSearch'

export const dynamic = 'force-dynamic'

/**
 * Player lookup — open to guests.
 *
 * The fields returned here (username, display name, avatar, level) are the same
 * ones the public leaderboard already publishes, and /search is a public route,
 * so gating this behind a session only produced an empty results list for
 * logged-out visitors. Banned accounts stay hidden either way, and a signed-in
 * caller never sees players blocked either way.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const q = normalisePlayerQuery(searchParams.get('q'))

  if (!q) return NextResponse.json([])

  const session = await auth()
  const hide = session ? await blockedEitherWay(parseInt(session.user.id)) : []

  const users = await prisma.user.findMany({
    // Shared with the /search page, so the two always find the same people.
    where: playerSearchWhere(q, hide),
    select: { id: true, username: true, displayName: true, avatarUrl: true, level: true },
    take: 8,
    orderBy: { username: 'asc' },
  })

  // Frame, nickname style, font and tag for each hit (one query, cached).
  return NextResponse.json(await withCosmetics(users))
}
