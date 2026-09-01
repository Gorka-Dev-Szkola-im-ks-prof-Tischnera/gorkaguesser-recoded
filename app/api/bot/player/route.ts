import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireBot } from '@/lib/botAuth'
import { allowBotRead } from '@/lib/botRateLimit'
import { displayStreak } from '@/lib/streak'
import { xpProgress } from '@/lib/levelUtils'
import { eloTitle, eloChevron } from '@/lib/bots/elo'

export const dynamic = 'force-dynamic'

/**
 * One player, addressed either by their GorkaGuesser username (`?username=`) or
 * by the Discord account they linked (`?discordId=`). The second form is what
 * makes `/stats` work with no arguments.
 *
 * This is a superset of the public profile card at /api/users/[username], with
 * the numbers that card leaves out — streak, gems, ELO decorations, season rank
 * — because a Discord embed has no second page to send people to.
 */
export async function GET(request: Request) {
  const denied = requireBot(request)
  if (denied) return denied
  if (!allowBotRead()) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 })

  const { searchParams } = new URL(request.url)
  const username = searchParams.get('username')?.trim()
  const discordId = searchParams.get('discordId')?.trim()

  if (!username && !discordId) {
    return NextResponse.json({ error: 'MISSING_QUERY' }, { status: 400 })
  }

  try {
    const user = await prisma.user.findFirst({
      // `username` is unique and `discordId` is unique, so at most one row can
      // match either way.
      where: discordId ? { discordId } : { username },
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
        coins: true,
        gems: true,
        totalScore: true,
        gamesPlayed: true,
        wins: true,
        versusWins: true,
        versusBestStreak: true,
        totalPlaytimeMs: true,
        puzzlesSolved: true,
        dailyStreak: true,
        streakLastDay: true,
        streakBest: true,
        botElo: true,
        botPeakElo: true,
        botMatchesPlayed: true,
        botMatchesWon: true,
        createdAt: true,
        lastActiveAt: true,
        isAdmin: true,
        isModerator: true,
        isBanned: true,
        discordId: true,
        discordLinkedAt: true,
        equippedTitleId: true,
        equippedFrameId: true,
      },
    })

    if (!user || user.isBanned) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    // Rank by level, matching the leaderboard's default view. Same
    // count-those-above idiom the website's own leaderboard uses.
    const [levelRank, cosmetics] = await Promise.all([
      prisma.user.count({ where: { isBanned: false, level: { gt: user.level } } }),
      (() => {
        const ids = [user.equippedTitleId, user.equippedFrameId].filter(Boolean) as number[]
        return ids.length
          ? prisma.shopItem.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, icon: true } })
          : Promise.resolve([])
      })(),
    ])

    const cosmeticsById = new Map(cosmetics.map((c) => [c.id, c]))
    const equippedTitle = user.equippedTitleId ? cosmeticsById.get(user.equippedTitleId) ?? null : null
    const equippedFrame = user.equippedFrameId ? cosmeticsById.get(user.equippedFrameId) ?? null : null

    return NextResponse.json({
      username: user.username,
      displayName: user.displayName || user.username,
      avatarUrl: user.avatarUrl,
      bannerUrl: user.bannerUrl,
      bio: user.bio,
      instagram: user.instagram,
      discordHandle: user.discord,
      level: user.level,
      experience: user.experience,
      xp: xpProgress(user.level, user.experience),
      rank: levelRank + 1,
      coins: user.coins,
      gems: user.gems,
      totalScore: user.totalScore,
      gamesPlayed: user.gamesPlayed,
      wins: user.wins,
      versusWins: user.versusWins,
      versusBestStreak: user.versusBestStreak,
      // BigInt in the database; JSON.stringify throws on it, so it leaves here
      // as a Number. Milliseconds stay exact well past any plausible playtime.
      totalPlaytimeMs: Number(user.totalPlaytimeMs),
      puzzlesSolved: user.puzzlesSolved,
      streak: displayStreak(user),
      streakBest: user.streakBest,
      elo: user.botElo,
      peakElo: user.botPeakElo,
      eloTitle: eloTitle(user.botElo),
      eloChevron: eloChevron(user.botElo),
      matchesPlayed: user.botMatchesPlayed,
      matchesWon: user.botMatchesWon,
      createdAt: user.createdAt,
      lastActiveAt: user.lastActiveAt,
      isAdmin: user.isAdmin,
      isModerator: user.isModerator,
      equippedTitle: equippedTitle ? { name: equippedTitle.name, icon: equippedTitle.icon } : null,
      equippedFrame: equippedFrame ? { name: equippedFrame.name, icon: equippedFrame.icon } : null,
      discordLinked: Boolean(user.discordId),
      discordLinkedAt: user.discordLinkedAt,
    })
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
