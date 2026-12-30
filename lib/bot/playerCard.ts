import { prisma } from '@/lib/prisma'
import { displayStreak } from '@/lib/streak'
import { xpProgress } from '@/lib/levelUtils'
import { eloTitle } from '@/lib/bots/elo'
import { periodPlace, periodPlayers, seasonPeriod } from '@/lib/periodStats'
import { currentSeason } from '@/lib/season'

/**
 * One player, as the Discord bot renders them.
 *
 * The field list is deliberately no wider than what an embed actually draws,
 * and no wider than what the site already makes public. `app/api/users/
 * [username]/route.ts` returns no coins, no gems and no email: that is this
 * app's public boundary, and a Discord command that anyone can run on anyone's
 * username must not quietly move it. `gems` and `lastActiveAt` in particular
 * are not public anywhere on the site: one is a currency balance, the other is
 * a "when were they last online" signal, and neither belongs in a chat message
 * about somebody else.
 *
 * The rule that keeps this honest: if no embed reads a field, it does not
 * belong in the payload.
 */

export interface PlayerCard {
  username: string
  displayName: string
  avatarUrl: string | null
  bannerUrl: string | null
  bio: string
  instagram: string
  discordHandle: string
  level: number
  xp: { current: number; needed: number; pct: number }
  rank: number
  totalScore: number
  gamesPlayed: number
  wins: number
  totalPlaytimeMs: number
  puzzlesSolved: number
  streak: number
  streakBest: number
  elo: number
  eloTitle: string
  matchesPlayed: number
  createdAt: Date
  isAdmin: boolean
  isModerator: boolean
  equippedTitle: { name: string; icon: string } | null
}

/**
 * Look a player up by their GorkaGuesser username or by the Discord account
 * they linked. Both columns are unique, so either way at most one row matches.
 * Returns null for an unknown or banned player: a banned account should not be
 * confirmable through a Discord command.
 */
export async function loadPlayerCard(
  by: { username: string } | { discordId: string },
): Promise<PlayerCard | null> {
  const user = await prisma.user.findFirst({
    where: 'discordId' in by ? { discordId: by.discordId } : { username: by.username },
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarUrl: true,
      bannerUrl: true,
      bio: true,
      instagram: true,
      discord: true,
      level: true,
      experience: true,
      totalScore: true,
      gamesPlayed: true,
      wins: true,
      totalPlaytimeMs: true,
      puzzlesSolved: true,
      dailyStreak: true,
      streakLastDay: true,
      streakBest: true,
      botElo: true,
      botMatchesPlayed: true,
      createdAt: true,
      isAdmin: true,
      isModerator: true,
      isBanned: true,
      equippedTitleId: true,
    },
  })

  if (!user || user.isBanned) return null

  // The place in the running season by points, the same number the profile and
  // /sezony show. Somebody who has not played this season is on no board yet:
  // their first game puts them behind everybody who has.
  const board = seasonPeriod((await currentSeason()).key)
  const [place, players, title] = await Promise.all([
    periodPlace(board, user.id),
    periodPlayers(board),
    user.equippedTitleId
      ? prisma.shopItem.findUnique({
          where: { id: user.equippedTitleId },
          select: { name: true, icon: true },
        })
      : Promise.resolve(null),
  ])

  return {
    username: user.username,
    displayName: user.displayName || user.username,
    avatarUrl: user.avatarUrl,
    bannerUrl: user.bannerUrl,
    bio: user.bio,
    instagram: user.instagram,
    discordHandle: user.discord,
    level: user.level,
    xp: xpProgress(user.level, user.experience),
    rank: place ?? players + 1,
    totalScore: user.totalScore,
    gamesPlayed: user.gamesPlayed,
    wins: user.wins,
    // BigInt in the database, and JSON.stringify throws on it. Milliseconds
    // stay exact as a Number well past any plausible playtime.
    totalPlaytimeMs: Number(user.totalPlaytimeMs),
    puzzlesSolved: user.puzzlesSolved,
    streak: displayStreak(user),
    streakBest: user.streakBest,
    elo: user.botElo,
    eloTitle: eloTitle(user.botElo),
    matchesPlayed: user.botMatchesPlayed,
    createdAt: user.createdAt,
    isAdmin: user.isAdmin,
    isModerator: user.isModerator,
    equippedTitle: title,
  }
}
