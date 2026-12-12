import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { loadPlayerCards } from '@/lib/cosmetics'
import { loadBadges } from '@/lib/badgesServer'
import { loadSchoolClasses, socialGraph } from '@/lib/friends'
import { presenceFor } from '@/lib/socket/presenceStore'
import { toFriendCard, type FriendsPayload } from '@/lib/friendsShape'

/*
 * GET /api/friends: everything the /znajomi page and the profile panel list.
 *
 *   friends   accepted, online first (as the realtime server shows them to the
 *             caller: hidden and blocked read offline), then by last activity
 *   incoming  requests to the caller, newest first
 *   outgoing  requests the caller sent, newest first
 *   blocked   players the caller blocked
 *
 * Four reads whatever the list length: the graph, the cards (cached), badges
 * and classes, plus activity times.
 */

const STATUS_RANK = { game: 0, lobby: 1, online: 2, offline: 3 } as const

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  try {
    const graph = await socialGraph(userId)
    const ids = [
      ...graph.friends.map((f) => f.id),
      ...graph.incoming.map((f) => f.id),
      ...graph.outgoing.map((f) => f.id),
      ...graph.blocked.map((f) => f.id),
    ]
    const [cards, badges, classes, activity] = await Promise.all([
      loadPlayerCards(ids),
      loadBadges(ids),
      loadSchoolClasses(ids),
      prisma.user.findMany({
        where: { id: { in: graph.friends.map((f) => f.id) } },
        select: { id: true, lastActiveAt: true, showOnline: true },
      }),
    ])
    const presence = presenceFor(userId, graph.friends.map((f) => f.id))
    // "Aktywny 2 h temu" only for players who show their status at all.
    const lastActive = new Map(activity.map((u) => [u.id, u.showOnline ? u.lastActiveAt : null]))

    const card = (id: number) => toFriendCard(id, cards, badges, classes)
    const friends = graph.friends
      .map((f) => {
        const base = card(f.id)
        if (!base) return null
        const p = presence.get(f.id)
        return {
          ...base,
          since: f.since.toISOString(),
          status: p?.status ?? 'offline',
          room: p?.room ?? null,
          lastActiveAt: lastActive.get(f.id)?.toISOString() ?? null,
        }
      })
      .filter((f): f is NonNullable<typeof f> => f !== null)
      .sort((a, b) =>
        STATUS_RANK[a.status] - STATUS_RANK[b.status]
        || (b.lastActiveAt ?? '').localeCompare(a.lastActiveAt ?? '')
        || a.displayName.localeCompare(b.displayName, 'pl'),
      )

    const withAt = (list: { id: number; at: Date }[]) =>
      list
        .map((r) => {
          const base = card(r.id)
          return base ? { ...base, at: r.at.toISOString() } : null
        })
        .filter((r): r is NonNullable<typeof r> => r !== null)

    const payload: FriendsPayload = {
      friends,
      incoming: withAt(graph.incoming),
      outgoing: withAt(graph.outgoing),
      blocked: withAt(graph.blocked),
    }
    return NextResponse.json(payload)
  } catch (err) {
    console.error('[friends GET]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
