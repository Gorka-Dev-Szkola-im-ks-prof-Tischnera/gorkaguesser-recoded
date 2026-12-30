/**
 * What both profile answers have in common: the account with its description
 * and cover, what the player wears, and the social half (badges, streak, the
 * running season, versus, puzzles, pass, class, friends in common, how the
 * viewer stands with them, their status, the showcase). GET /api/profile (your
 * own) and GET /api/users/[username] (somebody else's) both start here, so the
 * two can not drift apart. The shapes are in lib/profileSocialTypes.ts, where
 * client components can import them.
 *
 * What nobody else may see is decided here as well. A visitor never gets the
 * number of friends or anything about the school account except that there is
 * one; a guest never gets the status; and "last seen" stays with players who
 * show their status and with pairs where neither blocked the other.
 *
 * The reads go in rounds of about three, because that is the size of the pool.
 * Cards, badges and the season come from their own shared caches.
 */

import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/lib/generated/prisma/client'
import { loadCosmetics, loadPlayerCards, NO_COSMETICS } from '@/lib/cosmetics'
import { loadBadgeViews } from '@/lib/badgesServer'
import { parseShowcase } from '@/lib/badges'
import { BIO_MODES, readBioFacts, readBioStyle } from '@/lib/bio'
import { ROUNDS_PER_GAME } from '@/lib/constants'
import { displayStreak } from '@/lib/streak'
import { utcDayKey } from '@/lib/dayUtils'
import { xpProgress } from '@/lib/levelUtils'
import { periodPlace, seasonPeriod } from '@/lib/periodStats'
import { passProgress, SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import { currentSeasonSafe, effectiveSeasonXp } from '@/lib/season'
import { loadSeasonIndex, SEASON_ITEM_SELECT, seasonTag, type SeasonIndex } from '@/lib/seasonItems'
import { MODE_RULES } from '@/lib/versusModes'
import { mutualFriends, relationBetween } from '@/lib/friends'
import { presenceFor } from '@/lib/socket/presenceStore'
import type { PlayedMode, ProfileBase, ProfileItem, ProfileSocial, ShowcaseView, VersusModeLine } from '@/lib/profileSocialTypes'

/* ── Things ────────────────────────────────────────────────────────────────── */

/** The ShopItem columns behind a ProfileItem. */
export const PROFILE_ITEM_SELECT = {
  id: true, name: true, icon: true, imageUrl: true, category: true, rarity: true,
  frameEffect: true, titleEffect: true, pinEffect: true, nameEffect: true, stickerId: true,
  ...SEASON_ITEM_SELECT,
} as const satisfies Prisma.ShopItemSelect

/** An item as the answers carry it: with the season it comes from, and without any other column the row may have. */
export function toProfileItem(
  item: Prisma.ShopItemGetPayload<{ select: typeof PROFILE_ITEM_SELECT }>,
  seasons: SeasonIndex,
): ProfileItem {
  return {
    id: item.id,
    name: item.name,
    icon: item.icon,
    imageUrl: item.imageUrl,
    category: item.category,
    rarity: item.rarity,
    frameEffect: item.frameEffect,
    titleEffect: item.titleEffect,
    pinEffect: item.pinEffect,
    nameEffect: item.nameEffect,
    stickerId: item.stickerId,
    season: seasonTag(item, seasons),
  }
}

/* ── The account ───────────────────────────────────────────────────────────── */

/** The User columns `loadProfileBase` turns into an answer. */
export const PROFILE_SELECT = {
  id: true, username: true, displayName: true, avatarUrl: true, createdAt: true, isAdmin: true, isModerator: true,
  bannerUrl: true, bannerBlurBg: true, bannerY: true, bannerUnlocked: true,
  bio: true, bioStyle: true, bioFacts: true, instagram: true, discord: true,
  level: true, experience: true, totalScore: true, gamesPlayed: true, wins: true,
  botElo: true, botPeakElo: true, botMatchesPlayed: true, botMatchesWon: true,
  equippedFrameId: true, equippedThemeId: true, equippedTitleId: true, equippedFontId: true, equippedNameStyleId: true, equippedPinId: true,
  gorkaApiLink: { select: { id: true } },
} as const satisfies Prisma.UserSelect

/** The common part of both answers. Null when the account is gone. */
export async function loadProfileBase(
  user: Prisma.UserGetPayload<{ select: typeof PROFILE_SELECT }>,
  viewerId: number | null,
): Promise<ProfileBase | null> {
  const social = await loadProfileSocial(user.id, viewerId)
  if (!social) return null

  const wornIds = [
    user.equippedFrameId, user.equippedThemeId, user.equippedTitleId, user.equippedFontId, user.equippedNameStyleId, user.equippedPinId,
  ].filter((id) => id !== null)
  const [wornRows, cosmetics, seasons] = await Promise.all([
    wornIds.length > 0 ? prisma.shopItem.findMany({ where: { id: { in: wornIds } }, select: PROFILE_ITEM_SELECT }) : [],
    loadCosmetics([user.id]),
    loadSeasonIndex(),
  ])
  const worn = new Map(wornRows.map((item) => [item.id, toProfileItem(item, seasons)]))
  const wearing = (id: number | null) => (id === null ? null : (worn.get(id) ?? null))

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    bannerUrl: user.bannerUrl,
    bannerBlurBg: user.bannerBlurBg,
    bannerY: user.bannerY,
    bannerUnlocked: user.bannerUnlocked,
    bio: user.bio,
    bioStyle: readBioStyle(user.bioStyle),
    bioFacts: readBioFacts(user.bioFacts),
    instagram: user.instagram,
    discord: user.discord,
    level: user.level,
    xpProgress: xpProgress(user.level, user.experience),
    totalScore: user.totalScore,
    gamesPlayed: user.gamesPlayed,
    wins: user.wins,
    botElo: user.botElo,
    botPeakElo: user.botPeakElo,
    botMatchesPlayed: user.botMatchesPlayed,
    botMatchesWon: user.botMatchesWon,
    createdAt: user.createdAt.toISOString(),
    isAdmin: user.isAdmin,
    isModerator: user.isModerator,
    schoolAccount: user.gorkaApiLink !== null,
    equippedFrame: wearing(user.equippedFrameId),
    equippedTheme: wearing(user.equippedThemeId),
    equippedTitle: wearing(user.equippedTitleId),
    equippedFont: wearing(user.equippedFontId),
    equippedNameStyle: wearing(user.equippedNameStyleId),
    equippedPin: wearing(user.equippedPinId),
    cosmetics: cosmetics.get(user.id) ?? NO_COSMETICS,
    social,
  }
}

/* ── The social half ───────────────────────────────────────────────────────── */

const isModeKey = (k: string): k is keyof typeof MODE_RULES => Object.prototype.hasOwnProperty.call(MODE_RULES, k)

const DAY_MS = 24 * 60 * 60_000

/** The last `n` UTC day keys, oldest first, ending today. */
function lastDays(n: number, now = new Date()): string[] {
  const out: string[] = []
  for (let i = n - 1; i >= 0; i--) out.push(utcDayKey(new Date(now.getTime() - i * DAY_MS)))
  return out
}

/** The order of the statistics. The names are the ones the description uses. */
const PLAYED_MODES: readonly PlayedMode[] = ['solo', 'versus', 'puzzle', 'blitz']
const PLAYED_LABELS = new Map(BIO_MODES.map((m) => [m.id, m.label]))

interface PlayedRow {
  mode: PlayedMode
  /** Null for everything before the week that is asked for. */
  day: string | null
  count: number
  /** Solo only: how many of them were in the running season, how many scored nothing, and the best score of a game of the usual length. */
  inSeason: number
  empty: number
  best: number | null
}

/**
 * Every finished game that has a date: solo games, matches against bots and
 * daily puzzles, per mode and day for the last week and per mode for all the
 * time before it. One statement, so one connection. A match against people
 * leaves only totals behind (VersusModeStat), so those are added by the caller.
 */
function loadPlayed(userId: number, weekStart: string, seasonStart: Date): Promise<PlayedRow[]> {
  return prisma.$queryRaw<PlayedRow[]>`
    SELECT 'solo' AS mode,
           CASE WHEN "completedAt" >= ${weekStart}::timestamp THEN to_char("completedAt", 'YYYY-MM-DD') END AS day,
           COUNT(*)::int AS count,
           (COUNT(*) FILTER (WHERE "completedAt" >= ${seasonStart}::timestamp))::int AS "inSeason",
           (COUNT(*) FILTER (WHERE "totalScore" = 0))::int AS empty,
           MAX("totalScore") FILTER (WHERE "roundCount" <= ${ROUNDS_PER_GAME}) AS best
      FROM "GameSession" WHERE "userId" = ${userId} AND status = 'completed' GROUP BY 2
    UNION ALL
    SELECT CASE WHEN gamemode = 'blitz' THEN 'blitz' ELSE 'versus' END,
           CASE WHEN "createdAt" >= ${weekStart}::timestamp THEN to_char("createdAt", 'YYYY-MM-DD') END,
           COUNT(*)::int, 0, 0, NULL
      FROM "BotMatch" WHERE "userId" = ${userId} GROUP BY 1, 2
    UNION ALL
    SELECT 'puzzle',
           CASE WHEN "settledAt" >= ${weekStart}::timestamp THEN to_char("settledAt", 'YYYY-MM-DD') END,
           COUNT(*)::int, 0, 0, NULL
      FROM "PuzzleAttempt" WHERE "userId" = ${userId} AND "settledAt" IS NOT NULL GROUP BY 2`
}

/**
 * Games that were no win, out of the seasons the reset of the time before this update closed. It put `User.gamesPlayed` and `User.wins` back
 * to zero, left `versusWins` alone and archived the best players without a pass level (lib/seasonRoll.ts always writes one, and zeroes neither).
 */
async function loadUnwonBefore(userId: number): Promise<number> {
  const { _sum } = await prisma.seasonLeaderboardEntry.aggregate({ where: { userId, passLevel: 0 }, _sum: { gamesPlayed: true, wins: true } })
  return (_sum.gamesPlayed ?? 0) - (_sum.wins ?? 0)
}

const percent = (part: number, whole: number) => Math.round((part / whole) * 100)

async function loadProfileSocial(userId: number, viewerId: number | null): Promise<ProfileSocial | null> {
  const own = viewerId === userId
  const week = lastDays(7)
  const season = await currentSeasonSafe()
  const period = season ? seasonPeriod(season.key) : ''
  const friends = { where: { status: 'accepted' } }

  const [user, modeRows, played] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        level: true,
        gamesPlayed: true,
        wins: true,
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
        showOnline: true,
        lastActiveAt: true,
        gorkaApiLink: { select: { class: true } },
        clanMembership: { select: { clan: { select: { name: true } } } },
        streakDays: { where: { day: { gte: week[0] } }, select: { day: true, source: true } },
        periodStats: { where: { period }, select: { points: true, games: true, wins: true } },
        puzzleAttempts: {
          where: { solved: true, totalMs: { not: null } },
          orderBy: { totalMs: 'asc' },
          take: 1,
          select: { totalMs: true },
        },
        _count: { select: { friendRequestsSent: friends, friendRequestsReceived: friends } },
      },
    }),
    prisma.versusModeStat.findMany({ where: { userId }, select: { mode: true, matches: true, wins: true, bestScore: true } }),
    loadPlayed(userId, week[0], season?.startsAt ?? new Date(0)),
  ])
  if (!user) return null

  const other = viewerId !== null && !own ? viewerId : null
  const [badges, mutual, relation] = await Promise.all([
    loadBadgeViews(userId, own),
    other !== null ? mutualFriends(other, userId, 6) : null,
    other !== null ? relationBetween(other, userId) : own ? ('self' as const) : ('none' as const),
  ])

  const stat = user.periodStats[0] ?? { points: 0, games: 0, wins: 0 }
  const showcaseEntries = parseShowcase(user.showcase)
  const itemIds = showcaseEntries.flatMap((e) => (e.kind === 'item' ? [e.id] : []))
  const [owned, rank, mutualCards, unwonBefore] = await Promise.all([
    itemIds.length > 0
      ? prisma.userInventory.findMany({
          where: { userId, itemId: { in: itemIds }, item: { isActive: true } },
          select: { item: { select: PROFILE_ITEM_SELECT } },
        })
      : [],
    season && stat.games > 0 ? periodPlace(seasonPeriod(season.key), userId) : null,
    loadPlayerCards(mutual?.ids ?? []),
    loadUnwonBefore(userId),
  ])
  const seasons = await loadSeasonIndex()

  // The record per mode, the best one first. It is younger than most accounts.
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

  // What they play, and when. Matches against people have no date, only a
  // streak day that says there was at least one.
  const byMode: Record<PlayedMode, number> = { solo: 0, versus: 0, puzzle: 0, blitz: 0 }
  const byDay = new Map(week.map((day) => [day, 0]))
  for (const r of played) {
    byMode[r.mode] += r.count
    if (r.day !== null) byDay.set(r.day, (byDay.get(r.day) ?? 0) + r.count)
  }
  for (const d of user.streakDays) {
    if (d.source === 'versus') byDay.set(d.day, Math.max(1, byDay.get(d.day) ?? 0))
  }

  // `gamesPlayed` counts solo games and matches against people, `wins` counts
  // the solo games that scored and the matches that were won. So a game that is
  // in the first and not in the second is a solo game without a point, which
  // has a row, or a match that was lost. The result is only too small for
  // somebody who played before the old reset and was not in its archive.
  const tracked = modes.reduce((n, m) => n + m.matches, 0)
  const lost = user.gamesPlayed - user.wins + unwonBefore - played.reduce((n, r) => n + r.empty, 0)
  const matches = Math.max(user.versusWins + Math.max(0, lost), tracked)
  for (const m of modes) byMode[m.mode === 'blitz' ? 'blitz' : 'versus'] += m.matches
  byMode.versus += matches - tracked

  const soloInSeason = played.reduce((n, r) => n + r.inSeason, 0)
  // The season counts solo games and matches together. Taking the solo ones
  // out leaves the matches: never fewer than were won, never more than ever.
  const seasonMatches = Math.max(stat.wins, Math.min(matches, stat.games - soloInSeason))

  // Under SEASON_PREVIEW the points as they are, like the pass itself (readSeasonXp in lib/season.ts).
  const pass = season ? passProgress(season.preview ? user.seasonXp : effectiveSeasonXp(user, season.key)) : null

  const badgeIds = new Set(badges.map((b) => b.id))
  const itemById = new Map(owned.map((o) => [o.item.id, toProfileItem(o.item, seasons)]))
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

  // The realtime server knows about blocks only of players who are connected,
  // so the row from the database has the last word.
  const blocked = relation === 'blocked' || relation === 'blocked_by'
  const seen = viewerId !== null && !blocked ? presenceFor(viewerId, [userId]).get(userId) : undefined
  const status = seen?.status ?? 'offline'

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
    season: season && {
      key: season.key,
      name: season.name,
      label: season.label,
      points: stat.points,
      games: stat.games,
      matches: seasonMatches,
      wins: stat.wins,
      winRate: seasonMatches > 0 ? percent(stat.wins, seasonMatches) : null,
      rank,
    },
    games: {
      days: [...byDay].map(([day, count]) => ({ day, count })),
      modes: PLAYED_MODES.map((mode) => ({ mode, label: PLAYED_LABELS.get(mode) ?? mode, count: byMode[mode] })),
      best: played.reduce<number | null>((top, r) => (r.best === null ? top : Math.max(top ?? 0, r.best)), null),
    },
    versus: {
      wins: user.versusWins,
      matches,
      winRate: matches > 0 ? percent(user.versusWins, matches) : null,
      bestStreak: user.versusBestStreak,
      bestMode: modes[0] ?? null,
      modes,
      rating: user.botElo,
      peakRating: user.botPeakElo,
      botMatches: user.botMatchesPlayed,
      botWins: user.botMatchesWon,
    },
    puzzles: { solved: user.puzzlesSolved, bestMs: user.puzzleAttempts[0]?.totalMs ?? null },
    pass: season && pass && {
      seasonLabel: season.label,
      level: pass.level,
      xpInLevel: pass.xpInLevel,
      xpForNext: pass.xpForNext,
      tier: pass.level,
      max: SEASON_TRACK_LENGTH,
      pct: pass.pct,
      maxed: pass.maxed,
    },
    schoolClass: user.clanMembership?.clan.name ?? null,
    gorkaApi: { verified: user.gorkaApiLink !== null, schoolClass: own ? user.gorkaApiLink?.class?.toUpperCase() || null : null },
    friends: own ? user._count.friendRequestsSent + user._count.friendRequestsReceived : null,
    mutual: mutual && {
      count: mutual.count,
      players: mutual.ids.map((id) => mutualCards.get(id)).filter((c) => c !== undefined),
    },
    // "They blocked you" reads as no relation: it is theirs to know.
    relation: relation === 'blocked_by' ? 'none' : relation,
    presence: { status, room: seen?.room ?? null },
    lastSeenAt: other !== null && !blocked && user.showOnline && status === 'offline' ? (user.lastActiveAt?.toISOString() ?? null) : null,
    showcase,
  }
}
