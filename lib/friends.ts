/**
 * The social graph, server side.
 *
 * `Friendship` is one row per pair with `requesterId` / `addresseeId` and a
 * `status`:
 *   'pending'   requesterId asked addresseeId
 *   'accepted'  friends (either direction)
 *   'blocked'   requesterId blocked addresseeId. One row per blocker, so two
 *               players can block each other (two rows) and each unblock
 *               lifts only their own. A block removes every other row of the
 *               pair (friendship, pending requests both ways).
 *
 * Two things bite every new consumer:
 *
 *  1. The `@@unique([requesterId, addresseeId])` is DIRECTIONAL: (A,B) and
 *     (B,A) are both legal as far as Postgres is concerned. The routes in
 *     app/api/friends/ keep one non-block row per pair, so any query has to
 *     look in both directions.
 *  2. There is no cap on friend count, and the connection pool is `max: 3`.
 *     An unbounded `IN (...)` built from a friend list is a real hazard on a
 *     box that is also running the socket server.
 *
 * Every write here tells the realtime server (invalidateRealtimeSocial), so
 * presence, challenges and invites follow a new friend or a block at once.
 */

import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'
import { applyRealtimeRelation, invalidateRealtimeSocial, recentCoPlayers } from '@/lib/socket/presenceStore'

/**
 * Hard ceiling on how many friends feed a single query.
 *
 * Nobody at this school has 200 friends, and if they somehow do, a leaderboard
 * that shows the first 200 is a far better failure than a query that pins the
 * pool.
 */
export const MAX_FRIENDS_IN_QUERY = 200

/**
 * Ids of everyone who has an accepted friendship with `userId`.
 *
 * Does not include the caller: add them explicitly where a comparison should
 * feature the player themselves.
 */
export async function getFriendIds(userId: number): Promise<number[]> {
  const rows = await prisma.friendship.findMany({
    where: {
      status: 'accepted',
      OR: [{ requesterId: userId }, { addresseeId: userId }],
    },
    select: { requesterId: true, addresseeId: true },
    take: MAX_FRIENDS_IN_QUERY,
  })

  const ids = new Set<number>()
  for (const row of rows) {
    ids.add(row.requesterId === userId ? row.addresseeId : row.requesterId)
  }
  ids.delete(userId)
  return Array.from(ids)
}

/** How `viewer` stands with `target`. */
export type FriendRelation =
  | 'self'
  | 'none'
  | 'pending_sent'
  | 'pending_received'
  | 'friends'
  /** The viewer blocked them. */
  | 'blocked'
  /** They blocked the viewer. Shown to the viewer as 'none' where it leaks nothing. */
  | 'blocked_by'

export function pairWhere(a: number, b: number) {
  return {
    OR: [
      { requesterId: a, addresseeId: b },
      { requesterId: b, addresseeId: a },
    ],
  }
}

type PairRow = { requesterId: number; addresseeId: number; status: string }

/** The relation from a pair's rows (at most three: two blocks and one other). */
export function relationFromRows(viewerId: number, targetId: number, rows: PairRow[]): FriendRelation {
  if (viewerId === targetId) return 'self'
  if (rows.some((r) => r.status === 'blocked' && r.requesterId === viewerId)) return 'blocked'
  if (rows.some((r) => r.status === 'blocked' && r.requesterId === targetId)) return 'blocked_by'
  if (rows.some((r) => r.status === 'accepted')) return 'friends'
  const pending = rows.find((r) => r.status === 'pending')
  if (pending) return pending.requesterId === viewerId ? 'pending_sent' : 'pending_received'
  return 'none'
}

export async function relationBetween(viewerId: number, targetId: number): Promise<FriendRelation> {
  if (viewerId === targetId) return 'self'
  const rows = await prisma.friendship.findMany({
    where: pairWhere(viewerId, targetId),
    select: { requesterId: true, addresseeId: true, status: true },
  })
  return relationFromRows(viewerId, targetId, rows)
}

/**
 * Every player `userId` has any row with (friend, request, block, either
 * way), split by kind. One query; the friends list, suggestions and search
 * all start from it.
 */
export async function socialGraph(userId: number) {
  const rows = await prisma.friendship.findMany({
    where: { OR: [{ requesterId: userId }, { addresseeId: userId }] },
    select: { id: true, requesterId: true, addresseeId: true, status: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: MAX_FRIENDS_IN_QUERY * 3,
  })
  const friends: { id: number; since: Date }[] = []
  const incoming: { id: number; at: Date }[] = []
  const outgoing: { id: number; at: Date }[] = []
  const blocked: { id: number; at: Date }[] = []
  const blockedBy = new Set<number>()
  const touched = new Set<number>()
  for (const r of rows) {
    const other = r.requesterId === userId ? r.addresseeId : r.requesterId
    if (other === userId) continue
    touched.add(other)
    if (r.status === 'accepted') friends.push({ id: other, since: r.createdAt })
    else if (r.status === 'pending') (r.requesterId === userId ? outgoing : incoming).push({ id: other, at: r.createdAt })
    else if (r.status === 'blocked') {
      if (r.requesterId === userId) blocked.push({ id: other, at: r.createdAt })
      else blockedBy.add(other)
    }
  }
  // A block outranks anything else the pair has (there should be nothing).
  const hidden = new Set<number>([...blocked.map((b) => b.id), ...blockedBy])
  return {
    friends: friends.filter((f) => !hidden.has(f.id)),
    incoming: incoming.filter((f) => !hidden.has(f.id)),
    outgoing: outgoing.filter((f) => !hidden.has(f.id)),
    blocked,
    /** Blocked either way: never list, suggest or find them. */
    hidden,
    /** Any row at all: friends, requests, blocks. Suggestions skip these. */
    touched,
  }
}

const isUniqueClash = (err: unknown) => (err as { code?: string } | null)?.code === 'P2002'

/**
 * `me` blocks `them`: every other row of the pair goes (friendship, pending
 * requests either way), and one 'blocked' row (me -> them) stays. Idempotent.
 * The realtime server drops them from each other's lists and refuses
 * challenges and invites from then on (lib/socket/social.ts).
 */
export async function blockUser(me: number, them: number): Promise<void> {
  await prisma.$transaction([
    prisma.friendship.deleteMany({
      where: {
        AND: [
          pairWhere(me, them),
          { NOT: { status: 'blocked' } },
        ],
      },
    }),
    // A pending or accepted (me, them) row was just deleted, so the upsert
    // only ever meets an existing block of mine.
    prisma.friendship.upsert({
      where: { requesterId_addresseeId: { requesterId: me, addresseeId: them } },
      update: { status: 'blocked' },
      create: { requesterId: me, addresseeId: them, status: 'blocked' },
    }),
  ]).catch((err) => {
    // Two parallel blocks: the other one wrote the same row.
    if (!isUniqueClash(err)) throw err
  })
  // At once, not on the next presence tick: the pair drops off each other's
  // lists now. Challenges and invites read the database anyway.
  applyRealtimeRelation(me, them, 'blocked')
}

/** Everyone `userId` blocked or is blocked by: one indexed query, for lists that only need to hide them. */
export async function blockedEitherWay(userId: number): Promise<number[]> {
  const rows = await prisma.friendship.findMany({
    where: { status: 'blocked', OR: [{ requesterId: userId }, { addresseeId: userId }] },
    select: { requesterId: true, addresseeId: true },
    take: MAX_FRIENDS_IN_QUERY,
  })
  return rows.map((r) => (r.requesterId === userId ? r.addresseeId : r.requesterId))
}

/** Lift `me`'s block on `them` (theirs on me, if any, stays). */
export async function unblockUser(me: number, them: number): Promise<boolean> {
  const res = await prisma.friendship.deleteMany({ where: { requesterId: me, addresseeId: them, status: 'blocked' } })
  invalidateRealtimeSocial([me, them])
  return res.count > 0
}

/**
 * A friend request from a new player to the person whose referral link they
 * signed up with (lib/gorkaapi referral cookie, /register/referral).
 *
 * Only a request, never a friendship: the code in the link is the referrer's
 * public username, so anyone can sign up "from" anyone's link. The new player
 * asked by opening the link; the referrer still says yes with one tap on the
 * `friend_request` notification (Akceptuj / Odrzuć), like any other request.
 * Idempotent: any existing row between the two (friends, pending either way,
 * a block either way) means nothing is created. Never throws.
 */
export async function requestFriendOnReferral(referrerId: number, refereeId: number): Promise<boolean> {
  if (referrerId === refereeId) return false
  try {
    const [rows, people] = await Promise.all([
      prisma.friendship.findMany({
        where: pairWhere(referrerId, refereeId),
        select: { id: true },
      }),
      prisma.user.findMany({
        where: { id: { in: [referrerId, refereeId] } },
        select: { id: true, username: true, displayName: true, isBanned: true },
      }),
    ])
    const referee = people.find((u) => u.id === refereeId)
    const referrer = people.find((u) => u.id === referrerId)
    if (!referee || !referrer || referrer.isBanned || referee.isBanned) return false
    if (rows.length > 0) return false
    try {
      await prisma.friendship.create({ data: { requesterId: refereeId, addresseeId: referrerId, status: 'pending' } })
    } catch (err) {
      if (isUniqueClash(err)) return false // a parallel call got there first
      throw err
    }
    invalidateRealtimeSocial([referrerId, refereeId])
    await createNotification(
      referrerId,
      'friend_request',
      'Nowy gracz z Twojego linku',
      `${referee.displayName || referee.username} dołączył(a) z Twojego linku i chce zostać Twoim znajomym.`,
      `/profile/${encodeURIComponent(referee.username)}`,
      refereeId,
    ).catch(() => null)
    return true
  } catch (err) {
    // A bonus on top of a sign-up: it must never fail the sign-up itself.
    console.error('[requestFriendOnReferral] failed', err)
    return false
  }
}

/**
 * Friends `a` and `b` share, up to `limit` ids, plus the full count. One
 * query (two friend sets intersected in SQL).
 */
export async function mutualFriends(a: number, b: number, limit = 6): Promise<{ count: number; ids: number[] }> {
  if (a === b) return { count: 0, ids: [] }
  const rows = await prisma.$queryRaw<{ id: number }[]>`
    SELECT x.id FROM (
      SELECT CASE WHEN "requesterId" = ${a} THEN "addresseeId" ELSE "requesterId" END AS id
        FROM "Friendship" WHERE status = 'accepted' AND (${a} IN ("requesterId", "addresseeId"))
      INTERSECT
      SELECT CASE WHEN "requesterId" = ${b} THEN "addresseeId" ELSE "requesterId" END AS id
        FROM "Friendship" WHERE status = 'accepted' AND (${b} IN ("requesterId", "addresseeId"))
    ) x
    JOIN "User" u ON u.id = x.id AND u."isBanned" = false
    LIMIT ${MAX_FRIENDS_IN_QUERY}`
  const ids = rows.map((r) => Number(r.id))
  return { count: ids.length, ids: ids.slice(0, limit) }
}

/**
 * How many friends each candidate shares with `userId`, for a list of search
 * results: one grouped query. Candidates with none are absent.
 */
export async function mutualCounts(userId: number, candidateIds: number[], friendIds?: number[]): Promise<Map<number, number>> {
  const out = new Map<number, number>()
  const mine = (friendIds ?? (await getFriendIds(userId))).slice(0, MAX_FRIENDS_IN_QUERY)
  const ids = [...new Set(candidateIds)].filter((id) => id !== userId).slice(0, MAX_FRIENDS_IN_QUERY)
  if (mine.length === 0 || ids.length === 0) return out
  const rows = await prisma.$queryRaw<{ id: number; n: number }[]>`
    SELECT CASE WHEN f."requesterId" = ANY(${ids}::int[]) THEN f."requesterId" ELSE f."addresseeId" END AS id,
           COUNT(*)::int AS n
      FROM "Friendship" f
     WHERE f.status = 'accepted'
       AND ((f."requesterId" = ANY(${ids}::int[]) AND f."addresseeId" = ANY(${mine}::int[]))
         OR (f."addresseeId" = ANY(${ids}::int[]) AND f."requesterId" = ANY(${mine}::int[])))
     GROUP BY 1`
  for (const r of rows) out.set(Number(r.id), Number(r.n))
  return out
}

/** Class labels a player can filter by: class teams, then GorkaAPI school classes. */
export async function knownClassLabels(): Promise<string[]> {
  const [clans, school] = await Promise.all([
    prisma.clan.findMany({ where: { isActive: true }, select: { name: true }, orderBy: { name: 'asc' }, take: 60 }),
    prisma.$queryRaw<{ label: string }[]>`
      SELECT DISTINCT UPPER(class) AS label FROM "GorkaApiLink"
       WHERE class IS NOT NULL AND class <> '' ORDER BY 1 LIMIT 60`,
  ])
  const out = new Set<string>()
  for (const c of clans) out.add(c.name)
  for (const s of school) out.add(s.label)
  return [...out]
}

/**
 * The class each player is in, for "Klasa 2B" on chips: the in-game class
 * team (ClanMembership) first, else the verified school class from GorkaAPI.
 * One query for the list.
 */
export async function loadSchoolClasses(userIds: number[]): Promise<Map<number, string>> {
  const out = new Map<number, string>()
  const ids = [...new Set(userIds)].filter((id) => Number.isInteger(id) && id > 0)
  if (ids.length === 0) return out
  const rows = await prisma.$queryRaw<{ id: number; clan: string | null; school: string | null }[]>`
    SELECT u.id, c.name AS clan, g.class AS school
      FROM "User" u
      LEFT JOIN "ClanMembership" m ON m."userId" = u.id
      LEFT JOIN "Clan" c ON c.id = m."clanId"
      LEFT JOIN "GorkaApiLink" g ON g."userId" = u.id
     WHERE u.id = ANY(${ids}::int[])`
  for (const r of rows) {
    const label = r.clan || (r.school ? r.school.toUpperCase() : null)
    if (label) out.set(Number(r.id), label)
  }
  return out
}

export type SuggestionReason = 'class' | 'mutual' | 'recent'

export interface Suggestion {
  id: number
  reasons: SuggestionReason[]
  /** Shared friends, for "3 wspólnych znajomych". */
  mutual: number
  /** The shared class label, when that is a reason. */
  schoolClass: string | null
  score: number
}

/**
 * People `userId` may know: classmates (the same class team, or the same
 * GorkaAPI school class), friends of friends (by how many they share), and
 * recent human versus opponents (kept in memory by the socket server). Never
 * the player, a friend, someone with a pending request either way, a block
 * either way, or a banned account. About five reads, all bounded.
 */
export async function friendSuggestions(userId: number, limit = 20): Promise<Suggestion[]> {
  const graph = await socialGraph(userId)
  const skip = new Set<number>([userId, ...graph.touched])
  const friendIds = graph.friends.map((f) => f.id).slice(0, MAX_FRIENDS_IN_QUERY)

  const [me, mutualRows] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        clanMembership: { select: { clanId: true, clan: { select: { name: true } } } },
        gorkaApiLink: { select: { class: true } },
      },
    }),
    friendIds.length === 0
      ? Promise.resolve([] as { id: number; n: number }[])
      : prisma.$queryRaw<{ id: number; n: number }[]>`
          SELECT x.id, COUNT(*)::int AS n FROM (
            SELECT CASE WHEN f."requesterId" = ANY(${friendIds}::int[]) THEN f."addresseeId" ELSE f."requesterId" END AS id
              FROM "Friendship" f
             WHERE f.status = 'accepted'
               AND (f."requesterId" = ANY(${friendIds}::int[]) OR f."addresseeId" = ANY(${friendIds}::int[]))
          ) x
          GROUP BY x.id
          ORDER BY n DESC
          LIMIT 60`,
  ])

  const clanId = me?.clanMembership?.clanId ?? null
  const clanName = me?.clanMembership?.clan.name ?? null
  const schoolClass = me?.gorkaApiLink?.class ?? null

  const classRows = await prisma.user.findMany({
    where: {
      id: { not: userId },
      isBanned: false,
      OR: [
        ...(clanId !== null ? [{ clanMembership: { clanId } }] : []),
        ...(schoolClass ? [{ gorkaApiLink: { class: { equals: schoolClass, mode: 'insensitive' as const } } }] : []),
      ],
    },
    select: { id: true },
    orderBy: { lastActiveAt: { sort: 'desc', nulls: 'last' } },
    take: clanId !== null || schoolClass ? 40 : 0,
  })

  const byId = new Map<number, Suggestion>()
  const touch = (id: number) => {
    let s = byId.get(id)
    if (!s) { s = { id, reasons: [], mutual: 0, schoolClass: null, score: 0 }; byId.set(id, s) }
    return s
  }
  const classLabel = clanName || (schoolClass ? schoolClass.toUpperCase() : null)
  for (const r of classRows) {
    if (skip.has(r.id)) continue
    const s = touch(r.id)
    s.reasons.push('class')
    s.schoolClass = classLabel
    s.score += 30
  }
  for (const r of mutualRows) {
    const id = Number(r.id)
    if (skip.has(id)) continue
    const s = touch(id)
    s.reasons.push('mutual')
    s.mutual = Number(r.n)
    s.score += 10 * Math.min(Number(r.n), 5)
  }
  for (const id of recentCoPlayers(userId, 7 * 24 * 60 * 60_000, 20)) {
    if (skip.has(id)) continue
    const s = touch(id)
    s.reasons.push('recent')
    s.score += 25
  }
  if (byId.size === 0) return []

  // Banned accounts drop out; the mutual and recent sources did not check.
  const alive = await prisma.user.findMany({
    where: { id: { in: [...byId.keys()] }, isBanned: false },
    select: { id: true },
  })
  const ok = new Set(alive.map((u) => u.id))
  return [...byId.values()]
    .filter((s) => ok.has(s.id))
    .sort((a, b) => b.score - a.score || a.id - b.id)
    .slice(0, limit)
}
