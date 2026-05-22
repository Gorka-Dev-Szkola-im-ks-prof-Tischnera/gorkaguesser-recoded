import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { coinsFromScore, xpFromCoins } from '@/lib/scoreUtils'
import { handleLevelUp } from '@/lib/levelUtils'
import { calcXpBoost, calcCoinsBoost, calcGemsBoostFromRestriction, calcGemsBoostFromTime, type ModifierKey } from '@/lib/gameSettings'

const schema = z.object({
  sessionId: z.number().int().positive(),
})

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const { sessionId } = parsed.data
    const userId = parseInt(session.user.id)

    const gameSession = await prisma.gameSession.findUnique({
      where: { id: sessionId },
      include: { rounds: true },
    })

    if (!gameSession || gameSession.userId !== userId) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }
    if (gameSession.status !== 'active') {
      return NextResponse.json({ error: 'Already finished' }, { status: 409 })
    }

    const totalScore = gameSession.rounds.reduce((sum, r) => sum + r.score, 0)

    // Apply modifier boosts
    const mods: ModifierKey[] = (() => { try { return JSON.parse(gameSession.modifiers) } catch { return [] } })()
    const xpMultiplier    = 1 + calcXpBoost(mods)
    const coinsMultiplier = 1 + calcCoinsBoost(mods)

    const baseCoins = coinsFromScore(totalScore)
    const coinsEarned = Math.round(baseCoins * coinsMultiplier)
    const baseXp = xpFromCoins(baseCoins)
    const xpEarned = Math.round(baseXp * xpMultiplier)

    // Use server-stored timePerRound — never trust the client for reward calculation
    const restrictionBoost = calcGemsBoostFromRestriction(gameSession.gamemode)
    const timeBoost = calcGemsBoostFromTime(gameSession.timePerRound > 0 ? gameSession.timePerRound : 60)
    const gemsEarned = Math.max(0, Math.floor((totalScore / 500) * (1 + restrictionBoost + timeBoost)))

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        level: true, experience: true, isBanned: true,
        gamesPlayed: true, totalPlaytimeMs: true,
        referredById: true, referralQualified: true, referralSelfRewarded: true,
        xpBoostActiveUntil: true, xpBoostMultiplier: true,
        coinsBoostActiveUntil: true, coinsBoostMultiplier: true,
      },
    })
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })
    if (user.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })

    const now = new Date()
    const xpBoostFactor = (user.xpBoostActiveUntil && user.xpBoostActiveUntil > now)
      ? user.xpBoostMultiplier : 1.0
    const coinsBoostFactor = (user.coinsBoostActiveUntil && user.coinsBoostActiveUntil > now)
      ? user.coinsBoostMultiplier : 1.0

    const finalXpEarned = Math.round(xpEarned * xpBoostFactor)
    const finalCoinsEarned = Math.round(coinsEarned * coinsBoostFactor)

    const { newLevel, newXP, levelsGained } = handleLevelUp(user.level, user.experience, finalXpEarned)

    const completedAt = now
    const playedMs = completedAt.getTime() - gameSession.createdAt.getTime()

    // Build quest progress updates before the transaction
    const activeQuests = await prisma.userQuest.findMany({
      where: {
        userId,
        completed: false,
        claimedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      include: { quest: true },
    })

    const questUpdates = activeQuests.flatMap((uq) => {
      const q = uq.quest
      if (q.requirementType === 'reach_level') {
        return [prisma.userQuest.update({
          where: { id: uq.id },
          data: newLevel >= q.requirementValue
            ? { progress: newLevel, completed: true, completedAt: now }
            : { progress: newLevel },
        })]
      }
      const increment =
        q.requirementType === 'play_games' ? 1 :
        q.requirementType === 'score_total' ? totalScore :
        q.requirementType === 'win_games' ? (totalScore > 0 ? 1 : 0) : 0
      if (increment === 0) return []
      const newProgress = Math.min(uq.progress + increment, q.requirementValue)
      const nowComplete = newProgress >= q.requirementValue
      return [prisma.userQuest.update({
        where: { id: uq.id },
        data: {
          progress: newProgress,
          completed: nowComplete,
          completedAt: nowComplete && !uq.completed ? now : uq.completedAt,
        },
      })]
    })

    // Check referral qualification after this game
    const newGamesPlayed = user.gamesPlayed + 1
    const newPlaytimeMs = Number(user.totalPlaytimeMs) + playedMs
    const QUALIFY_GAMES = 10
    const QUALIFY_PLAYTIME_MS = 60 * 60 * 1000
    const REFERRAL_COINS = 50
    const REFERRAL_GEMS = 10

    const justQualified =
      user.referredById != null &&
      !user.referralQualified &&
      (newGamesPlayed >= QUALIFY_GAMES || newPlaytimeMs >= QUALIFY_PLAYTIME_MS)

    // Single transaction: session + user stats + all quest progress atomically
    await prisma.$transaction([
      prisma.gameSession.update({
        where: { id: sessionId },
        data: { status: 'completed', totalScore, coinsEarned: finalCoinsEarned, gemsEarned, xpEarned: finalXpEarned, completedAt },
      }),
      prisma.user.update({
        where: { id: userId },
        data: {
          coins: { increment: justQualified && !user.referralSelfRewarded ? finalCoinsEarned + REFERRAL_COINS : finalCoinsEarned },
          gems: { increment: justQualified && !user.referralSelfRewarded ? gemsEarned + REFERRAL_GEMS : gemsEarned },
          totalScore: { increment: totalScore },
          experience: newXP,
          level: newLevel,
          gamesPlayed: { increment: 1 },
          wins: totalScore > 0 ? { increment: 1 } : undefined,
          totalPlaytimeMs: { increment: BigInt(playedMs) },
          ...(justQualified ? { referralQualified: true, referralSelfRewarded: true } : {}),
        },
      }),
      ...questUpdates,
    ])

    return NextResponse.json({
      totalScore,
      coinsEarned: finalCoinsEarned,
      gemsEarned,
      xpEarned: finalXpEarned,
      newLevel,
      levelsGained,
      rounds: gameSession.rounds.map((r) => ({
        roundNumber: r.roundNumber,
        score: r.score,
        distance: r.distance,
        wrongFloor: r.wrongFloor,
      })),
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
