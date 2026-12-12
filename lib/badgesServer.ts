import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'
import {
  BADGES,
  deriveBadges,
  orderBadges,
  type BadgeId,
  type GrantableBadgeId,
} from '@/lib/badges'

/*
 * Badges on the server: who has what, and the admin writes.
 *
 * loadBadges(ids) answers a whole list in ONE statement (pool of three): the
 * User rows with their GorkaAPI link flag and the granted UserBadge ids
 * aggregated in. Results are cached per user for CACHE_MS on globalThis, so
 * the Next route bundles and the socket server share them, the same way
 * lib/cosmetics.ts shares its cache. grantBadge/revokeBadge clear it.
 */

const CACHE_MS = 30_000
const CACHE_MAX = 4000
const CHUNK = 500

interface Row {
  id: number
  streakBest: number
  level: number
  versusWins: number
  isModerator: boolean
  verified: boolean
  granted: string[] | null
}

interface Entry { at: number; ids: BadgeId[] }

const store = globalThis as unknown as { __ggBadgeCache?: Map<number, Entry> }
function cache(): Map<number, Entry> {
  if (!store.__ggBadgeCache) store.__ggBadgeCache = new Map()
  return store.__ggBadgeCache
}

function remember(userId: number, ids: BadgeId[], now: number) {
  const c = cache()
  c.delete(userId)
  c.set(userId, { at: now, ids })
  if (c.size > CACHE_MAX) {
    const first = c.keys().next().value
    if (first !== undefined) c.delete(first)
  }
}

async function queryFacts(ids: number[]): Promise<Row[]> {
  return prisma.$queryRaw<Row[]>`
    SELECT u.id, GREATEST(u."streakBest", u."dailyStreak") AS "streakBest", u.level, u."versusWins", u."isModerator",
           (g.id IS NOT NULL) AS verified,
           COALESCE(array_agg(b."badgeId") FILTER (WHERE b."badgeId" IS NOT NULL), ARRAY[]::text[]) AS granted
      FROM "User" u
      LEFT JOIN "GorkaApiLink" g ON g."userId" = u.id
      LEFT JOIN "UserBadge" b ON b."userId" = u.id
     WHERE u.id = ANY(${ids}::int[])
     GROUP BY u.id, g.id`
}

function badgesOf(r: Row): BadgeId[] {
  const derived = deriveBadges({
    streakBest: r.streakBest,
    level: r.level,
    versusWins: r.versusWins,
    gorkaApiVerified: r.verified,
    isModerator: r.isModerator,
  })
  return orderBadges([...derived, ...(r.granted ?? [])])
}

/**
 * Every badge each player has (derived and granted), most prestigious first,
 * keyed by user id. Accounts that do not exist are absent. Never throws: on a
 * database error it logs and answers from the cache, so a list still renders.
 */
export async function loadBadges(userIds: Iterable<number | null | undefined>): Promise<Map<number, BadgeId[]>> {
  const ids = [...new Set([...userIds].filter((id): id is number => typeof id === 'number' && Number.isInteger(id) && id > 0))]
  const out = new Map<number, BadgeId[]>()
  if (ids.length === 0) return out
  const now = Date.now()
  const c = cache()
  const missing: number[] = []
  for (const id of ids) {
    const hit = c.get(id)
    if (hit && now - hit.at < CACHE_MS) out.set(id, hit.ids)
    else missing.push(id)
  }
  if (missing.length === 0) return out
  try {
    for (let i = 0; i < missing.length; i += CHUNK) {
      const rows = await queryFacts(missing.slice(i, i + CHUNK))
      for (const r of rows) {
        const list = badgesOf(r)
        remember(r.id, list, now)
        out.set(r.id, list)
      }
    }
  } catch (e) {
    console.error('[loadBadges] failed', e)
    for (const id of missing) {
      const stale = c.get(id)
      if (stale && !out.has(id)) out.set(id, stale.ids)
    }
  }
  return out
}

/** Forget the cached badges of a player (or everyone). */
export function invalidateBadges(userId?: number | null): void {
  if (userId == null) cache().clear()
  else cache().delete(userId)
}

/** One badge as the profile shelf shows it. */
export interface BadgeView {
  id: BadgeId
  /** When it was granted; null for a derived badge (the data earns it). */
  grantedAt: string | null
  /** The admin's note on a granted badge, shown to the owner only. */
  reason: string | null
}

/**
 * A profile's badges with the grant dates: two reads, one for the facts and
 * one for the UserBadge rows (dates and notes). `withReasons` only for the
 * owner and admins: a grant note may say more than the badge.
 */
export async function loadBadgeViews(userId: number, withReasons = false): Promise<BadgeView[]> {
  const [ids, rows] = await Promise.all([
    loadBadges([userId]).then((m) => m.get(userId) ?? []),
    prisma.userBadge.findMany({ where: { userId }, select: { badgeId: true, createdAt: true, reason: true } }),
  ])
  const byId = new Map(rows.map((r) => [r.badgeId, r]))
  return ids.map((id) => {
    const row = byId.get(id)
    return {
      id,
      grantedAt: row ? row.createdAt.toISOString() : null,
      reason: withReasons && row?.reason ? row.reason : null,
    }
  })
}

export type GrantResult = { ok: true; granted: boolean } | { ok: false; error: string; status: number }

/**
 * Give a player a badge. Idempotent: a second grant changes nothing and sends
 * no second notification (the unique (userId, badgeId) key decides, so two
 * parallel clicks cannot both win). The notification names the admin as the
 * actor, so the panel shows who gave it.
 */
export async function grantBadge(opts: {
  userId: number
  badgeId: GrantableBadgeId
  grantedById: number
  reason: string
  notify?: boolean
}): Promise<GrantResult> {
  const target = await prisma.user.findUnique({ where: { id: opts.userId }, select: { id: true, username: true } })
  if (!target) return { ok: false, error: 'Nie znaleziono gracza', status: 404 }
  const reason = opts.reason.trim().slice(0, 300)
  const created = await prisma.userBadge.createMany({
    data: [{ userId: opts.userId, badgeId: opts.badgeId, grantedById: opts.grantedById, reason }],
    skipDuplicates: true,
  })
  invalidateBadges(opts.userId)
  if (created.count === 0) return { ok: true, granted: false }
  if (opts.notify !== false) {
    const def = BADGES[opts.badgeId]
    await createNotification(
      opts.userId,
      'badge_granted',
      `Nowa odznaka: ${def.name}`,
      reason || def.how,
      `/profile/${encodeURIComponent(target.username)}`,
      opts.grantedById,
    ).catch(() => null)
  }
  return { ok: true, granted: true }
}

/** Take a granted badge away. A derived one cannot be revoked (the data earns it). */
export async function revokeBadge(userId: number, badgeId: GrantableBadgeId): Promise<boolean> {
  const res = await prisma.userBadge.deleteMany({ where: { userId, badgeId } })
  invalidateBadges(userId)
  return res.count > 0
}
