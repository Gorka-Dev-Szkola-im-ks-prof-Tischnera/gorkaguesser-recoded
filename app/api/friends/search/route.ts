import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/lib/generated/prisma/client'
import { loadPlayerCards } from '@/lib/cosmetics'
import { loadBadges } from '@/lib/badgesServer'
import { knownClassLabels, loadSchoolClasses, mutualCounts, socialGraph } from '@/lib/friends'
import { toFriendCard, type SearchEntry, type SearchRelation } from '@/lib/friendsShape'
import { normalisePlayerQuery, playerSearchWhere } from '@/lib/playerSearch'
import { checkRateLimit, createRateLimitStore } from '@/lib/rateLimit'

export const dynamic = 'force-dynamic'

/*
 * GET /api/friends/search?q=nick&klasa=2B[&classes=1]
 *
 * The Szukaj tab of /znajomi: players by nick or display name, by class, or
 * both. Unlike the public /api/search it knows the caller, so every hit
 * carries how they stand (friends, request sent, request waiting) and the
 * friends in common, and players blocked either way never show up.
 * `classes=1` adds the class labels the filter offers.
 */

const PAGE = 20
const limiter = createRateLimitStore()
const CLASS_RE = /^[\p{L}\p{N} ._-]{1,40}$/u

export async function GET(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  if (!checkRateLimit(limiter, String(userId), 60, 60_000)) {
    return NextResponse.json({ error: 'Zwolnij trochę' }, { status: 429 })
  }

  const { searchParams } = new URL(request.url)
  const q = normalisePlayerQuery(searchParams.get('q'))
  const rawClass = (searchParams.get('klasa') ?? '').trim()
  const klasa = CLASS_RE.test(rawClass) ? rawClass : null
  const wantClasses = searchParams.get('classes') === '1'

  try {
    const classes = wantClasses ? await knownClassLabels() : undefined
    if (!q && !klasa) return NextResponse.json({ results: [], classes })

    const graph = await socialGraph(userId)
    const where: Prisma.UserWhereInput = {
      AND: [
        q ? playerSearchWhere(q) : { isBanned: false },
        { id: { notIn: [userId, ...graph.hidden] } },
        klasa
          ? {
              OR: [
                { clanMembership: { clan: { name: { equals: klasa, mode: 'insensitive' } } } },
                { gorkaApiLink: { class: { equals: klasa, mode: 'insensitive' } } },
              ],
            }
          : {},
      ],
    }
    const hits = await prisma.user.findMany({
      where,
      select: { id: true },
      orderBy: [{ lastActiveAt: { sort: 'desc', nulls: 'last' } }, { username: 'asc' }],
      take: PAGE,
    })
    const ids = hits.map((h) => h.id)
    const friendIds = graph.friends.map((f) => f.id)
    const [cards, badges, schoolClasses, mutual] = await Promise.all([
      loadPlayerCards(ids),
      loadBadges(ids),
      loadSchoolClasses(ids),
      mutualCounts(userId, ids, friendIds),
    ])

    const friends = new Set(friendIds)
    const sent = new Set(graph.outgoing.map((r) => r.id))
    const waiting = new Set(graph.incoming.map((r) => r.id))
    const relationOf = (id: number): SearchRelation =>
      friends.has(id) ? 'friends' : sent.has(id) ? 'pending_sent' : waiting.has(id) ? 'pending_received' : 'none'

    const results: SearchEntry[] = []
    for (const id of ids) {
      const card = toFriendCard(id, cards, badges, schoolClasses)
      if (card) results.push({ ...card, relation: relationOf(id), mutual: mutual.get(id) ?? 0 })
    }
    return NextResponse.json({ results, classes })
  } catch (err) {
    console.error('[friends search]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
