import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { coinsFromScore, xpFromCoins } from '@/lib/scoreUtils'
import { handleLevelUp } from '@/lib/levelUtils'
import { calcXpBoost, calcCoinsBoost, calcGemsBoostFromRestriction, calcGemsBoostFromTime, type ModifierKey } from '@/lib/gameSettings'
import { buildQuestProgressUpdates } from '@/lib/questProgress'
import { ensureQuestWindows } from '@/lib/questWindows'
import { STREAK_SELECT, planStreakTouch } from '@/lib/streak'
import { utcDayKey } from '@/lib/dayUtils'
import { clanPoints, planClanPoints } from '@/lib/clans'
import { analyseSoloGame } from '@/lib/antiBot'
import { sessionSignals } from '@/lib/botSignals'
import { currentSeason, seasonXpSyncOps } from '@/lib/season'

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

    // One score per round number. The unique index on (sessionId, roundNumber)
    // already stops duplicate rows; this keeps a stray duplicate from an older
    // row (written before that index existed) from multiplying the payout.
    const roundsByNumber = new Map<number, number>()
    for (const r of gameSession.rounds) {
      if (!roundsByNumber.has(r.roundNumber)) roundsByNumber.set(r.roundNumber, r.score)
    }
    const totalScore = Array.from(roundsByNumber.values()).reduce((sum, s) => sum + s, 0)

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
        ...STREAK_SELECT,
      },
    })
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })
    if (user.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })

    const now = new Date()
    // An expired boost is never cleared from the row — `activate` only ever
    // writes a new expiry — so liveness is a clock check, not a null check.
    const xpBoostActive = user.xpBoostActiveUntil !== null && user.xpBoostActiveUntil > now
    const coinsBoostActive = user.coinsBoostActiveUntil !== null && user.coinsBoostActiveUntil > now
    const xpBoostFactor = xpBoostActive ? user.xpBoostMultiplier : 1.0
    const coinsBoostFactor = coinsBoostActive ? user.coinsBoostMultiplier : 1.0

    const finalXpEarned = Math.round(xpEarned * xpBoostFactor)
    const finalCoinsEarned = Math.round(coinsEarned * coinsBoostFactor)

    const { newLevel, newXP, levelsGained } = handleLevelUp(user.level, user.experience, finalXpEarned)

    const completedAt = now
    const playedMs = completedAt.getTime() - gameSession.createdAt.getTime()

    // Materialize the player's quest windows first. `buildQuestProgressUpdates`
    // only ever updates rows that already exist, so without this a player who
    // has never opened the season-pass page earns no quest progress at all —
    // the windows were previously created only by `GET /api/quests`.
    await ensureQuestWindows(userId, now)

    // Playing counts as activity for the daily streak.
    const streakPlan = planStreakTouch(user, now)

    // Build quest progress updates before the transaction
    const questUpdates = await buildQuestProgressUpdates(userId, {
      sessionScore: totalScore,
      newLevel,
      xpEarned: finalXpEarned,
      coinsEarned: finalCoinsEarned,
      gemsEarned,
      isVersus: false,
      won: totalScore > 0,
      modifierCount: mods.length,
    }, now)

    // Class points ride in the same transaction, so a game that rolls back
    // never credits the class. A game that itself looks scripted gives the
    // class nothing; the flag it raises (below) then freezes later games too.
    const scripted = sessionSignals(gameSession.rounds, sessionId, now).some((s) => s.severity === 'high')
    const clan = await planClanPoints(userId, scripted ? 0 : clanPoints.solo(totalScore), now)
    // The same XP is also battle-pass points; a pile from an older season is
    // zeroed first, inside the transaction (lib/season.ts).
    const passSeason = await currentSeason()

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
    // The status check above ran on a stale read, so parallel finishes of the
    // same game would all pass it. `status: 'active'` in the write is the real
    // guard: only one transaction can flip the row, every other one matches
    // nothing, throws P2025 and rolls back its coin/gem/quest/clan writes too.
    await prisma.$transaction([
      prisma.gameSession.update({
        where: { id: sessionId, userId, status: 'active' },
        data: { status: 'completed', totalScore, coinsEarned: finalCoinsEarned, gemsEarned, xpEarned: finalXpEarned, completedAt },
      }),
      ...seasonXpSyncOps(userId, passSeason),
      prisma.user.update({
        where: { id: userId },
        data: {
          coins: { increment: justQualified && !user.referralSelfRewarded ? finalCoinsEarned + REFERRAL_COINS : finalCoinsEarned },
          gems: { increment: justQualified && !user.referralSelfRewarded ? gemsEarned + REFERRAL_GEMS : gemsEarned },
          totalScore: { increment: totalScore },
          experience: newXP,
          level: newLevel,
          seasonXp: { increment: finalXpEarned },
          gamesPlayed: { increment: 1 },
          wins: totalScore > 0 ? { increment: 1 } : undefined,
          // Folded into the existing update rather than issued as a second
          // write to the same row.
          dailyStreak: streakPlan.streak,
          streakLastDay: utcDayKey(now),
          streakBest: Math.max(user.streakBest, streakPlan.streak),
          totalPlaytimeMs: { increment: BigInt(playedMs) },
          ...(justQualified ? { referralQualified: true, referralSelfRewarded: true } : {}),
        },
      }),
      prisma.streakDay.createMany({
        data: [{ userId, day: utcDayKey(now), source: 'game' }],
        skipDuplicates: true,
      }),
      ...questUpdates,
      ...clan.ops,
    ])

    // After the commit, so the history checks see this game too. Never throws.
    await analyseSoloGame(userId, sessionId, gameSession.rounds, now)

    return NextResponse.json({
      totalScore,
      coinsEarned: finalCoinsEarned,
      gemsEarned,
      xpEarned: finalXpEarned,
      newLevel,
      levelsGained,
      // What the consumable boost was worth on this run. Purely descriptive —
      // the granted amounts above are unchanged. `base` is the reward after the
      // in-game modifier multipliers but BEFORE the bought boost, so
      // `base + bonus === <currency>Earned` exactly, rounding included.
      boost: {
        xp: {
          active: xpBoostActive,
          multiplier: xpBoostFactor,
          base: xpEarned,
          bonus: finalXpEarned - xpEarned,
          expiresAt: xpBoostActive && user.xpBoostActiveUntil
            ? user.xpBoostActiveUntil.toISOString()
            : null,
        },
        coins: {
          active: coinsBoostActive,
          multiplier: coinsBoostFactor,
          base: coinsEarned,
          bonus: finalCoinsEarned - coinsEarned,
          expiresAt: coinsBoostActive && user.coinsBoostActiveUntil
            ? user.coinsBoostActiveUntil.toISOString()
            : null,
        },
      },
      clan: clan.clanId ? { name: clan.clanName, points: clan.points } : null,
      rounds: gameSession.rounds.map((r) => ({
        roundNumber: r.roundNumber,
        score: r.score,
        distance: r.distance,
        wrongFloor: r.wrongFloor,
      })),
    })
  } catch (err) {
    if (err instanceof Error && (err as { code?: string }).code === 'P2025') {
      return NextResponse.json({ error: 'Already finished' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
