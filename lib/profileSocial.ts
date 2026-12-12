/**
 * The social and stats half of a profile, shared by the public profile
 * (GET /api/users/[username]) and the own profile (GET /api/profile): badges,
 * streak, versus record, puzzles, season pass tier, class, the GorkaAPI chip,
 * friends in common, how the viewer stands with them, their online status,
 * and the showcase they pinned.
 *
 * Two rounds of reads (the pool is max 3): the account with its class,
 * GorkaAPI link, last week of streak days and fastest puzzle folded in, plus
 * the per-mode versus record; then the badges, the pair's friendship rows,
 * friends in common and the pinned items. Cards and badges come from their
 * shared caches. The shapes are in lib/profileSocialTypes.ts so client
 * components can import them.
 */

import { prisma } from '@/lib/prisma'
import { loadPlayerCards } from '@/lib/cosmetics'
import { loadBadgeViews } from '@/lib/badgesServer'
import { parseShowcase } from '@/lib/badges'
import { displayStreak } from '@/lib/streak'
import { utcDayKey } from '@/lib/dayUtils'
import { passProgress, SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import { currentSeasonSafe, effectiveSeasonXp } from '@/lib/season'
import { MODE_RULES } from '@/lib/versusModes'
import { mutualFriends, relationBetween } from '@/lib/friends'
import { presenceFor } from '@/lib/socket/presenceStore'
import type { ProfileSocial, ShowcaseView, VersusModeLine } from '@/lib/profileSocialTypes'

export type { ProfileSocial } from '@/lib/profileSocialTypes'

const isModeKey = (k: string): k is keyof typeof MODE_RULES => Object.prototype.hasOwnProperty.call(MODE_RULES, k)

const DAY_MS = 24 * 60 * 60_000

/** The last `n` UTC day keys, oldest first, ending today. */
function lastDays(n: number, now = new Date()): string[] {
  const out: string[] = []
  for (let i = n - 1; i >= 0; i--) out.push(utcDayKey(new Date(now.getTime() - i * DAY_MS)))
  return out
}

export async function loadProfileSocial(userId: number, viewerId: number | null): Promise<ProfileSocial | null> {
  const own = viewerId === userId
  const week = lastDays(7)

  const [user, modeRows, season] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        level: true,
        dailyStreak: true,
        streakLastDay: true,
        streakBest: true,
        versusWins: true,
        versusBestStreak: true,
        botElo: true,
        botPeakElo: true,
        botMatchesPlayed: true,
        botMatchesWon: true,
        puzzlesSolved: true,
        seasonXp: true,
        seasonKey: true,
        showcase: true,
        gorkaApiLink: { select: { class: true } },
        clanMembership: { select: { clan: { select: { name: true } } } },
        streakDays: { where: { day: { gte: week[0] } }, select: { day: true } },
        puzzleAttempts: {
          where: { solved: true, totalMs: { not: null } },
          orderBy: { totalMs: 'asc' },
          take: 1,
          select: { totalMs: true },
        },
      },
    }),
    prisma.versusModeStat.findMany({ where: { userId }, select: { mode: true, matches: true, wins: true, bestScore: true } }),
    currentSeasonSafe(),
  ])
  if (!user) return null

  const other = viewerId !== null && !own ? viewerId : null
  const showcaseEntries = parseShowcase(user.showcase)
  const itemIds = showcaseEntries.flatMap((e) => (e.kind === 'item' ? [e.id] : []))

  const [badges, mutual, relation, owned] = await Promise.all([
    loadBadgeViews(userId, own),
    other !== null ? mutualFriends(other, userId, 6) : Promise.resolve(null),
    other !== null ? relationBetween(other, userId) : Promise.resolve(own ? ('self' as const) : ('none' as const)),
    itemIds.length === 0
      ? Promise.resolve([])
      : prisma.userInventory.findMany({
          where: { userId, itemId: { in: itemIds }, item: { isActive: true } },
          select: {
            item: {
              select: {
                id: true, name: true, icon: true, imageUrl: true, category: true, rarity: true,
                frameEffect: true, titleEffect: true, pinEffect: true, nameEffect: true, stickerId: true,
              },
            },
          },
        }),
  ])
  const mutualCards = mutual && mutual.ids.length > 0 ? await loadPlayerCards(mutual.ids) : null

  // Versus: lifetime wins from the account, matches and the best mode from
  // the per-mode record (kept since the social update; older matches only
  // count as wins).
  const modes: VersusModeLine[] = modeRows
    .filter((r) => r.matches > 0)
    .map((r) => ({
      mode: r.mode,
      label: isModeKey(r.mode) ? MODE_RULES[r.mode].label : r.mode,
      matches: r.matches,
      wins: r.wins,
      bestScore: r.bestScore,
    }))
    .sort((a, b) => b.wins - a.wins || b.matches - a.matches)
  const tracked = modes.reduce((n, m) => n + m.matches, 0)
  const trackedWins = modes.reduce((n, m) => n + m.wins, 0)

  const pass = season
    ? (() => {
        const p = passProgress(effectiveSeasonXp(user, season.key))
        return { seasonLabel: season.label, tier: p.level, max: SEASON_TRACK_LENGTH, pct: p.pct, maxed: p.maxed }
      })()
    : null

  const badgeIds = new Set(badges.map((b) => b.id))
  const itemById = new Map(owned.map((o) => [o.item.id, o.item]))
  const showcase: ShowcaseView[] = []
  for (const e of showcaseEntries) {
    if (e.kind === 'badge' && badgeIds.has(e.id)) showcase.push(e)
    else if (e.kind === 'item') {
      const item = itemById.get(e.id)
      if (item) showcase.push({ kind: 'item', id: e.id, item })
    }
  }

  const current = displayStreak(user)
  const activeDays = new Set(user.streakDays.map((d) => d.day))
  const schoolClass = user.clanMembership?.clan.name || (user.gorkaApiLink?.class ? user.gorkaApiLink.class.toUpperCase() : null)
  const p = presenceFor(viewerId ?? 0, [userId]).get(userId)

  return {
    badges,
    badgeProgress: own
      ? { streakBest: Math.max(user.streakBest, user.dailyStreak), level: user.level, versusWins: user.versusWins }
      : null,
    streak: {
      current,
      // The column only moves forward on a played day, so an old account
      // can hold a live streak longer than its recorded best.
      best: Math.max(user.streakBest, user.dailyStreak, current),
      week: week.map((d) => activeDays.has(d)),
      today: activeDays.has(week[week.length - 1]),
    },
    versus: {
      wins: user.versusWins,
      matches: Math.max(tracked, user.versusWins),
      winRate: tracked >= 5 ? Math.round((trackedWins / tracked) * 100) : null,
      bestStreak: user.versusBestStreak,
      bestMode: modes[0] ?? null,
      modes,
      rating: user.botElo,
      peakRating: user.botPeakElo,
      botMatches: user.botMatchesPlayed,
      botWins: user.botMatchesWon,
    },
    puzzles: { solved: user.puzzlesSolved, bestMs: user.puzzleAttempts[0]?.totalMs ?? null },
    pass,
    schoolClass,
    gorkaApi: user.gorkaApiLink
      ? { verified: true, schoolClass: user.gorkaApiLink.class ? user.gorkaApiLink.class.toUpperCase() : null }
      : { verified: false, schoolClass: null },
    mutual: mutual
      ? { count: mutual.count, players: mutual.ids.map((id) => mutualCards?.get(id)).filter((c) => c !== undefined) }
      : null,
    // "They blocked you" reads as no relation: it is theirs to know.
    relation: relation === 'blocked_by' ? 'none' : relation,
    presence: { status: p?.status ?? 'offline', room: p?.room ?? null },
    showcase,
  }
}
