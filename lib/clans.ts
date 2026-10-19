import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/lib/generated/prisma/client'
import { utcDayKey } from '@/lib/dayUtils'
import { mulberry32 } from '@/lib/rng'
import type { MatchResult } from '@/lib/bots/elo'

/**
 * Class clans: every player can sign up to their school class and the points
 * they earn while playing are pooled into it. Each class has its own ten-tier
 * pass that the whole class grinds together.
 *
 * Points are pooled per Season.number (the same season the leaderboard resets
 * on), so a season reset also starts every class pass from zero. Rows are
 * written through `planClanPoints`, which returns un-awaited Prisma ops in the
 * same shape as `planGrant`, so a finish route folds them into its own
 * `$transaction` and the class can never be credited for a game that rolled back.
 */

/** Most points one player can add to their class per UTC day. Keeps a grinder (or a script) from carrying a whole class alone. */
export const CLAN_DAILY_CAP = 1500

/** Season points a member needs to have given their class before they may claim its pass rewards. Stops last-day joiners collecting ten tiers for nothing. */
export const CLAN_MIN_CONTRIBUTION = 150

/** Days a player has to stay in a class before they can switch to another. */
export const CLAN_SWITCH_COOLDOWN_DAYS = 14

/** A misclick is fixable: for this long after joining, switching is free. */
export const CLAN_SWITCH_GRACE_MS = 24 * 3_600_000

/** When a member who joined at `joinedAt` may next switch class. */
export function switchOpensAt(joinedAt: Date): Date {
  return new Date(joinedAt.getTime() + CLAN_SWITCH_COOLDOWN_DAYS * 86_400_000)
}

/** Season total a class needs for each of its ten tiers. */
export const CLAN_TIER_POINTS = [2_000, 6_000, 12_000, 20_000, 30_000, 45_000, 65_000, 90_000, 120_000, 160_000] as const

/** How each activity converts into class points. */
export const clanPoints = {
  /** Solo game: one point per 10 score, so a perfect five-round game (5 × 500) is 250. */
  solo: (score: number) => Math.max(0, Math.floor(score / 10)),
  /** Versus: same as solo, plus a bonus for winning a match against at least one other human. */
  versus: (score: number, won: boolean, humans: number) =>
    Math.max(0, Math.floor(score / 10)) + (won && humans > 1 ? 40 : 0),
  /** A solved daily puzzle. */
  puzzle: 60,
  /** A bot match only counts while it still pays (the daily bot cap applies here too). A forfeit gives nothing. */
  bot: (result: MatchResult, paid: boolean) => (paid ? (result === 'win' ? 30 : result === 'forfeit' ? 0 : 10) : 0),
}

/* ── Season ──────────────────────────────────────────────────────────────── */

let seasonCache: { value: number; at: number } | null = null

/**
 * The running Season.number, cached for a minute. Never creates a season: when
 * none exists yet the pass runs as season 1, which is exactly the number the
 * admin season reset will bootstrap.
 */
export async function currentClanSeason(): Promise<number> {
  if (seasonCache && Date.now() - seasonCache.at < 60_000) return seasonCache.value
  const season = await prisma.season.findFirst({ where: { endedAt: null }, select: { number: true } })
  const value = season?.number ?? 1
  seasonCache = { value, at: Date.now() }
  return value
}

/* ── Points ──────────────────────────────────────────────────────────────── */

export interface ClanPointsPlan {
  /** Points actually credited after the daily cap; 0 when the player has no class. */
  points: number
  clanId: number | null
  clanName: string | null
  ops: Prisma.PrismaPromise<unknown>[]
}

const NO_CLAN: ClanPointsPlan = { points: 0, clanId: null, clanName: null, ops: [] }

/**
 * Plan the class-point writes for one finished activity.
 *
 * Returns nothing to write when the player has no class, their class has been
 * archived, the daily cap is spent, or they carry an open high-severity bot
 * flag: a suspected script keeps playing normally but stops feeding the class
 * until a moderator has looked at it.
 */
export async function planClanPoints(userId: number, rawPoints: number, now: Date = new Date()): Promise<ClanPointsPlan> {
  const wanted = Math.max(0, Math.floor(rawPoints))

  const membership = await prisma.clanMembership.findUnique({
    where: { userId },
    select: { clanId: true, clan: { select: { name: true, isActive: true } } },
  })
  if (!membership || !membership.clan.isActive) return NO_CLAN
  // Still says which class, so the summary can tell "nothing this time" apart from "no class".
  if (wanted === 0) return { ...NO_CLAN, clanId: membership.clanId, clanName: membership.clan.name }

  const day = utcDayKey(now)
  const [today, suspicious, season] = await Promise.all([
    prisma.clanDailyPoints.findUnique({ where: { userId_day: { userId, day } }, select: { points: true } }),
    prisma.botFlag.count({ where: { userId, status: 'open', severity: 'high' } }),
    currentClanSeason(),
  ])
  if (suspicious > 0) return { ...NO_CLAN, clanId: membership.clanId, clanName: membership.clan.name }

  const points = Math.min(wanted, CLAN_DAILY_CAP - (today?.points ?? 0))
  if (points <= 0) return { ...NO_CLAN, clanId: membership.clanId, clanName: membership.clan.name }

  return {
    points,
    clanId: membership.clanId,
    clanName: membership.clan.name,
    ops: [
      prisma.clanDailyPoints.upsert({
        where: { userId_day: { userId, day } },
        create: { userId, day, points },
        update: { points: { increment: points } },
      }),
      prisma.clanContribution.upsert({
        where: { clanId_userId_season: { clanId: membership.clanId, userId, season } },
        create: { clanId: membership.clanId, userId, season, points },
        update: { points: { increment: points } },
      }),
    ],
  }
}

/** Season totals for every class, as a map of clanId → points. */
export async function clanSeasonTotals(season: number): Promise<Map<number, number>> {
  const rows = await prisma.clanContribution.groupBy({
    by: ['clanId'],
    where: { season },
    _sum: { points: true },
  })
  return new Map(rows.map((r) => [r.clanId, r._sum.points ?? 0]))
}

/** Highest tier (1-10) a season total has reached, 0 for none. */
export function tiersReached(total: number): number {
  return CLAN_TIER_POINTS.filter((p) => total >= p).length
}

/* ── Names ───────────────────────────────────────────────────────────────── */

/** "2b" from "2B", "3 tl" → "3-tl". Lowercase ASCII, digits and dashes only. */
export function clanSlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
}

/* ── The class pass ──────────────────────────────────────────────────────── */

type PoolEntry =
  | { kind: 'coins' | 'gems' | 'xp'; value: number; name: string; icon: string }
  | { kind: 'item'; item: string; name: string; icon: string }
  | { kind: 'title'; title: string; effect: string; rarity: string; name: string; icon: string }

/**
 * Tiers 2 to 9 draw from this pool in an order seeded by the class id, so no
 * two classes walk the same pass. Tier 1 and tier 10 are fixed: a small coin
 * start, and a legendary title carrying the class's own name.
 */
function classPool(clanName: string): PoolEntry[] {
  return [
    { kind: 'coins', value: 600, name: '600 monet', icon: '🪙' },
    { kind: 'gems', value: 30, name: '30 gemów', icon: '💎' },
    { kind: 'xp', value: 1500, name: '1 500 XP', icon: '⭐' },
    { kind: 'item', item: 'XP Boost x2', name: 'XP Boost x2', icon: '🚀' },
    { kind: 'item', item: 'Coins Boost x1.5', name: 'Coins Boost x1.5', icon: '💰' },
    { kind: 'item', item: 'Drewniana skrzynka', name: 'Drewniana skrzynka', icon: '📦' },
    { kind: 'item', item: 'Srebrna skrzynka', name: 'Srebrna skrzynka', icon: '🎁' },
    { kind: 'title', title: `Ekipa ${clanName}`, effect: 'glow', rarity: 'epic', name: `Tytuł „Ekipa ${clanName}”`, icon: '🏫' },
  ]
}

/**
 * The class title as a cosmetic. Created as an already-expired limited
 * edition: it stays active, so it shows in the inventory and on profiles, but
 * the shop filters it out and `isItemAvailable` refuses to sell or gift it.
 */
async function ensureClassTitle(title: string, effect: string, rarity: string, clanName: string) {
  const existing = await prisma.shopItem.findFirst({ where: { name: title, category: 'title' }, select: { id: true } })
  if (existing) return existing.id
  const item = await prisma.shopItem.create({
    data: {
      name: title,
      description: `Tytuł z karnetu klasy ${clanName}. Do zdobycia tylko razem z klasą.`,
      icon: '🏫',
      category: 'title',
      itemType: 'cosmetic',
      rarity,
      price: 0,
      currency: 'coins',
      isActive: true,
      isPermanent: true,
      isLimitedEdition: true,
      limitedUntil: new Date(0),
      titleEffect: effect,
    },
    select: { id: true },
  })
  return item.id
}

/**
 * Create the ten tiers for one class. Idempotent: tiers that already exist are
 * left alone (`skipDuplicates` on the clanId+tier key), so re-running it after
 * a failed create fills the gaps and never reshuffles a pass people are on.
 */
export async function ensureClanTrack(clan: { id: number; name: string }): Promise<void> {
  const rnd = mulberry32(clan.id * 2654435761)
  const pool = classPool(clan.name)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }

  const track: PoolEntry[] = [
    { kind: 'coins', value: 300, name: '300 monet', icon: '🪙' },
    ...pool,
    { kind: 'title', title: `Legenda ${clan.name}`, effect: 'rainbow', rarity: 'legendary', name: `Tytuł „Legenda ${clan.name}”`, icon: '👑' },
  ]

  const rows: Prisma.ClanRewardCreateManyInput[] = []
  for (let i = 0; i < track.length; i++) {
    const entry = track[i]
    const base = { clanId: clan.id, tier: i + 1, pointsNeeded: CLAN_TIER_POINTS[i], name: entry.name, icon: entry.icon }
    if (entry.kind === 'title') {
      const itemId = await ensureClassTitle(entry.title, entry.effect, entry.rarity, clan.name)
      rows.push({ ...base, rewardType: 'item', rewardItemId: itemId })
    } else if (entry.kind === 'item') {
      const item = await prisma.shopItem.findFirst({ where: { name: entry.item }, select: { id: true } })
      // A missing shop item falls back to coins rather than leaving a hole in
      // the pass, the same rule prisma/seedSummerRewards.ts follows.
      rows.push(item
        ? { ...base, rewardType: 'item', rewardItemId: item.id }
        : { ...base, name: '800 monet', icon: '🪙', rewardType: 'coins', rewardValue: 800 })
    } else {
      rows.push({ ...base, rewardType: entry.kind, rewardValue: entry.value })
    }
  }

  await prisma.clanReward.createMany({ data: rows, skipDuplicates: true })
}
