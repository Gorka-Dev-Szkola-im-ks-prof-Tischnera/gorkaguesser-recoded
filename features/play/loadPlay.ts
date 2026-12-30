import { clanSeasonTotals, currentClanSeason } from '@/lib/clans'
import { nextUtcMidnight, utcDayKey } from '@/lib/dayUtils'
import { isGorkaApiConfigured } from '@/lib/gorkaapi/config'
import { prisma } from '@/lib/prisma'
import { DAILY_COUNT, getDailyExpiresAt } from '@/lib/questWindows'
import { currentSeasonSafe, effectiveSeasonXp } from '@/lib/season'
import { passProgress } from '@/lib/seasonPass'
import { hasWelcome } from '@/lib/welcome'

/** Today's puzzle for this player. `none`: it has not been made yet. */
export type PuzzleDay = 'none' | 'fresh' | 'started' | 'solved' | 'played'

/** What the play screen shows about the player next to what the shell knows already (lib/shell.ts). */
export interface PlayData {
  /** when this was read, in milliseconds: tells an old copy of the page from a new one */
  at: number
  games: number
  wins: number
  score: number
  versusStreak: number
  streakBest: number
  /** today is already in the streak */
  playedToday: boolean
  /** the daily chest has not been opened today, or one was opened and nobody took what was in it */
  chest: boolean
  /** `total` is what a day has, also before the first game draws them */
  quests: { done: number; total: number; ready: number }
  puzzle: PuzzleDay
  /** "1:00": when the next puzzle, chest and quests come, on a Polish clock */
  newDay: string
  /** `reward`: something on the pass waits to be claimed */
  pass: { level: number; reward: boolean }
  /** the class's place in the school this season and its colour */
  clan: { place: number; color: string } | null
  /** the cards after the update have not been seen on this account */
  welcome: boolean
  /** the school login works on this server, so an account can be linked to it */
  school: boolean
}

type Place = { place: number; color: string }
const RANKED_FOR_MS = 60_000
let ranked: { at: number; classes: Promise<Map<string, Place>> } | null = null

async function rankClasses(): Promise<Map<string, Place>> {
  const [clans, totals] = await Promise.all([
    prisma.clan.findMany({ where: { isActive: true }, select: { id: true, slug: true, name: true, color: true } }),
    currentClanSeason().then(clanSeasonTotals),
  ])
  clans.sort((a, b) => (totals.get(b.id) ?? 0) - (totals.get(a.id) ?? 0) || a.name.localeCompare(b.name, 'pl'))
  return new Map(clans.map((c, k) => [c.slug, { place: k + 1, color: c.color }]))
}

/** The order of /klasy. Everybody's play screen asks for it, so one answer serves them all for a minute. */
async function classPlace(slug: string): Promise<Place | null> {
  const now = Date.now()
  if (!ranked || now - ranked.at > RANKED_FOR_MS) ranked = { at: now, classes: rankClasses() }
  try {
    return (await ranked.classes).get(slug) ?? null
  } catch (err) {
    // The strip then names the class without a place. The next visit asks again.
    console.error('[play] class ranking', err)
    ranked = null
    return null
  }
}

async function loadPuzzle(userId: number, now: Date): Promise<PuzzleDay> {
  const puzzle = await prisma.dailyPuzzle.findUnique({
    where: { date: utcDayKey(now) },
    select: { generatedAt: true, mode: true, attempts: { where: { userId }, select: { solved: true, settledAt: true }, take: 1 } },
  })
  if (!puzzle?.generatedAt || puzzle.mode !== 'scatter') return 'none'
  const [mine] = puzzle.attempts
  if (!mine) return 'fresh'
  return mine.solved ? 'solved' : mine.settledAt ? 'played' : 'started'
}

/** The numbers of the player themselves, and whether the pass has something for them. */
async function loadPlayer(userId: number) {
  const [season, user] = await Promise.all([
    currentSeasonSafe(),
    prisma.user.findUnique({
      where: { id: userId },
      select: { gamesPlayed: true, wins: true, totalScore: true, versusWinStreak: true, streakBest: true, streakLastDay: true, lastDailyClaimedAt: true, seasonXp: true, seasonKey: true, welcomeSeen: true, createdAt: true },
    }),
  ])
  if (!user) return null
  const { level } = passProgress(season ? (season.preview ? user.seasonXp : effectiveSeasonXp(user, season.key)) : 0)
  const reward = season && await prisma.levelReward.findFirst({ where: { season: season.key, isActive: true, requiredLevel: { lte: level }, claimed: { none: { userId } } }, select: { id: true } })
  return { user, pass: { level, reward: !!reward } }
}

/**
 * The most visited page of the game, so every question here is one row or one indexed list. The rows of today's quests exist only after the
 * first game or a look at the pass; until then the day shows as "0 z 3".
 */
export async function loadPlay(userId: number, clanSlug: string | null): Promise<PlayData | null> {
  const now = new Date()
  const [player, puzzle, quests, halfOpen, clan] = await Promise.all([
    loadPlayer(userId),
    loadPuzzle(userId, now),
    // Sunday's daily window ends together with the weekly one: the type tells them apart
    prisma.userQuest.findMany({ where: { userId, expiresAt: getDailyExpiresAt(now), quest: { type: 'daily' } }, select: { completed: true, claimedAt: true } }),
    prisma.chestOpening.findFirst({ where: { userId, collectedAt: null }, select: { id: true } }),
    clanSlug ? classPlace(clanSlug) : null,
  ])
  if (!player) return null
  const { user, pass } = player
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  return {
    at: now.getTime(),
    games: user.gamesPlayed,
    wins: user.wins,
    score: user.totalScore,
    versusStreak: user.versusWinStreak,
    streakBest: user.streakBest,
    playedToday: user.streakLastDay === utcDayKey(now),
    chest: !!halfOpen || !user.lastDailyClaimedAt || user.lastDailyClaimedAt.getTime() < midnight,
    quests: { done: quests.filter((q) => q.completed).length, total: quests.length || DAILY_COUNT, ready: quests.filter((q) => q.completed && !q.claimedAt).length },
    puzzle,
    newDay: nextUtcMidnight(now).toLocaleTimeString('pl-PL', { hour: 'numeric', minute: '2-digit', timeZone: 'Europe/Warsaw' }),
    pass,
    clan,
    welcome: hasWelcome(user),
    school: isGorkaApiConfigured(),
  }
}
