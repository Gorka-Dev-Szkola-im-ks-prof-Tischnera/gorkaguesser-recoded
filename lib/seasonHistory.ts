import { prisma } from '@/lib/prisma'
import type { SeasonCard, SeasonCardItem } from '@/lib/apiTypes'
import { periodPlace, periodPlayers, seasonPeriod } from '@/lib/periodStats'
import { currentSeason, effectiveSeasonXp, type SeasonInfo } from '@/lib/season'
import { isRetired, loadSeasonIndex, SEASON_ITEM_SELECT } from '@/lib/seasonItems'
import { passProgress, SEASON_TRACK_LENGTH, seasonDaysLeft, seasonLabel } from '@/lib/seasonPass'

/**
 * The seasons, one card each: the running one and every one before it, with
 * what the player had there. For /sezony and GET /api/seasons.
 *
 * A finished season is read from its archive (SeasonLeaderboardEntry), which
 * holds everybody who played in it since the update that made this file; an
 * older archive holds only the top of its board, and a `passLevel` of 0 there
 * means that nobody wrote it down. A season without an archive is the running
 * one, or one that ended a moment ago: the period rows and the account itself.
 */

/** Things on a card. The number of all that a player has from the season is `mine.items`. */
const CARD_ITEMS = 12

const RAREST_FIRST = ['legendary', 'epic', 'rare', 'uncommon', 'common']

/** Newest first. `userId` null is a guest: every `mine` is null and nothing is owned. */
export async function seasonCards(userId: number | null): Promise<SeasonCard[]> {
  const now = new Date()
  const live = await currentSeason()
  const seasons = await prisma.season.findMany({
    // Under SEASON_PREVIEW the season on show is the newest one there is.
    where: { startsAt: { lte: live.preview ? live.startsAt : now } },
    orderBy: [{ startsAt: 'desc' }, { number: 'desc' }],
    include: { _count: { select: { entries: true } }, entries: { where: { userId: userId ?? 0 } } },
  })
  const things = await seasonThings(seasons.map((s) => s.key), userId)

  return Promise.all(seasons.map(async (s): Promise<SeasonCard> => {
    const running = s.id === live.id && s.endedAt === null
    const own = things.get(s.key) ?? []
    const [entry] = s.entries
    const { players, mine } = s._count.entries > 0
      ? {
          players: s._count.entries,
          mine: entry ? { level: entry.level, passLevel: entry.passLevel, rank: entry.rank, points: entry.totalScore, games: entry.gamesPlayed } : null,
        }
      : await openBoard(s.key, userId, live)
    return {
      id: s.id,
      key: s.key,
      number: s.number,
      name: s.name || String(s.number),
      label: seasonLabel(s.name || String(s.number)),
      startsAt: s.startsAt.toISOString(),
      endsAt: (s.endedAt ?? s.endsAt)?.toISOString() ?? null,
      live: running,
      daysLeft: running ? seasonDaysLeft(s.endsAt, now) : null,
      players,
      trackLength: SEASON_TRACK_LENGTH,
      mine: mine && { ...mine, items: own.filter((item) => item.owned).length },
      items: own.slice(0, CARD_ITEMS),
    }
  }))
}

type Standing = Omit<NonNullable<SeasonCard['mine']>, 'items'>

/** A season without an archive, as it stands now. */
async function openBoard(key: string, userId: number | null, live: SeasonInfo): Promise<{ players: number; mine: Standing | null }> {
  const period = seasonPeriod(key)
  const [players, user] = await Promise.all([
    periodPlayers(period),
    userId === null
      ? null
      : prisma.user.findUnique({
          where: { id: userId },
          select: { id: true, level: true, seasonXp: true, seasonKey: true, periodStats: { where: { period } } },
        }),
  ])
  if (!user) return { players, mine: null }

  const isLive = key === live.key
  const [stat] = user.periodStats
  const pass = isLive && live.preview ? user.seasonXp : effectiveSeasonXp(user, isLive ? live : { key })
  // Quests and the puzzle move the pass without a match: in the running season that counts as playing, just not for a place.
  if (!stat?.games && !(isLive && pass > 0)) return { players, mine: null }
  return {
    players,
    mine: {
      level: user.level,
      passLevel: passProgress(pass).level,
      rank: stat ? await periodPlace(period, user.id) : null,
      points: stat?.points ?? 0,
      games: stat?.games ?? 0,
    },
  }
}

/** The cosmetics made for each season, the rarest first and the player's own before the rest. */
async function seasonThings(keys: string[], userId: number | null): Promise<Map<string, SeasonCardItem[]>> {
  const mine = { userId: userId ?? 0 }
  const [rows, index] = await Promise.all([
    prisma.shopItem.findMany({
      where: { seasonKey: { in: keys }, OR: [{ isActive: true }, { inventory: { some: mine } }] },
      select: {
        id: true, name: true, category: true, rarity: true, icon: true, imageUrl: true,
        frameEffect: true, titleEffect: true, pinEffect: true, nameEffect: true, stickerId: true,
        ...SEASON_ITEM_SELECT,
        inventory: { where: mine, select: { id: true } },
      },
    }),
    loadSeasonIndex(),
  ])
  rows.sort((a, b) =>
    RAREST_FIRST.indexOf(a.rarity) - RAREST_FIRST.indexOf(b.rarity) || b.inventory.length - a.inventory.length || a.id - b.id)

  const things = new Map<string, SeasonCardItem[]>()
  for (const { seasonKey, keepAfterSeason, inventory, ...item } of rows) {
    if (seasonKey === null) continue
    const own = things.get(seasonKey) ?? []
    own.push({ ...item, owned: inventory.length > 0, gone: isRetired({ seasonKey, keepAfterSeason }, index) })
    things.set(seasonKey, own)
  }
  return things
}
