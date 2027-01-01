import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { utcDayKey } from '@/lib/dayUtils'
import { calculateRoundScore } from '@/lib/scoreUtils'
import { planGrant } from '@/lib/grants'
import { currentSeason } from '@/lib/season'
import { planStreakTouch, STREAK_SELECT } from '@/lib/streak'
import { ensureQuestWindows } from '@/lib/questWindows'
import { clanPoints, planClanPoints } from '@/lib/clans'
import { MAP_SIZE_PX, buildingOf } from '@/lib/constants'
import { parseValidFloors } from '@/lib/validFloors'
import { PUZZLE_MAX_GUESSES, PUZZLE_SOLVE_THRESHOLD, puzzleReward } from '@/lib/puzzle'
import {
  bestGuessOf,
  buildReveal,
  parseGuesses,
  REVEAL_SELECT,
  type StoredGuess,
} from '@/lib/puzzleReveal'

export const dynamic = 'force-dynamic'

const schema = z.object({
  x: z.number().min(0).max(MAP_SIZE_PX),
  y: z.number().min(0).max(MAP_SIZE_PX),
  floor: z.number().int().min(1).max(5),
  building: z.enum(['WF-1', 'WF-2']).default('WF-1'),
})

/**
 * One guess at where the puzzle photo was taken.
 *
 * Scored server-side with the same `calculateRoundScore` the main game uses, so
 * a puzzle guess and a game guess mean the same thing. The correct coordinates
 * never reach the client until the attempt is over.
 *
 * The attempt settles when either the guesses run out or a guess clears the
 * solve threshold, and settling is what pays. It is guarded on `settledAt`
 * being null inside the transaction, which is what makes a double-submit
 * impossible to double-credit.
 */
export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)

  const body = schema.safeParse(await req.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })

  const puzzle = await prisma.dailyPuzzle.findUnique({
    where: { date: utcDayKey() },
    select: {
      id: true,
      // The reveal columns ride along: a settling guess is exactly the moment
      // the panorama and its place on the plan stop being the answer.
      ...REVEAL_SELECT,
      panorama: {
        select: {
          id: true, x: true, y: true, floor: true, building: true,
          validFloors: true, name: true,
        },
      },
    },
  })
  if (!puzzle) return NextResponse.json({ error: 'PUZZLE_NOT_READY' }, { status: 404 })

  const attempt = await prisma.puzzleAttempt.findUnique({
    where: { userId_puzzleId: { userId, puzzleId: puzzle.id } },
    select: {
      id: true, startedAt: true, assembledAt: true, settledAt: true,
      guessesUsed: true, bestScore: true, guesses: true, piecesPlaced: true,
      variant: true,
    },
  })
  if (!attempt) return NextResponse.json({ error: 'NOT_STARTED' }, { status: 409 })
  /* The jigsaw used to gate the guess. It no longer does: a player who
     recognises the corridor from two pieces has earned the right to say so, and
     forcing them to finish a puzzle they have already solved in their head is
     busywork. What keeps this from being a map quiz is the reward: assembling
     pays PUZZLE_ASSEMBLED_BONUS on top, so the jigsaw is the profitable line
     rather than the compulsory one. */
  if (attempt.settledAt) return NextResponse.json({ error: 'ALREADY_SETTLED' }, { status: 409 })
  if (attempt.guessesUsed >= PUZZLE_MAX_GUESSES) {
    return NextResponse.json({ error: 'NO_GUESSES_LEFT' }, { status: 409 })
  }

  const { x, y, floor, building } = body.data
  // Said out loud, or "złe piętro" would send the player looking on the other floors of the wrong building.
  const wrongBuilding = building !== buildingOf(puzzle.panorama.building)
  const result = calculateRoundScore(
    { building, floor, x, y },
    { building: buildingOf(puzzle.panorama.building), floor: puzzle.panorama.floor, x: puzzle.panorama.x, y: puzzle.panorama.y },
    parseValidFloors(puzzle.panorama.validFloors),
  )

  const guesses: StoredGuess[] = parseGuesses(attempt.guesses)
  guesses.push({ x, y, floor, building, score: result.score })

  const guessesUsed = attempt.guessesUsed + 1
  const bestScore = Math.max(attempt.bestScore, result.score)
  const solved = bestScore >= PUZZLE_SOLVE_THRESHOLD
  const shouldSettle = solved || guessesUsed >= PUZZLE_MAX_GUESSES

  if (!shouldSettle) {
    // Optimistic lock on guessesUsed: parallel guesses all read the same count,
    // and each one would otherwise come back with its own distance, enough to
    // trilaterate the spot and then settle with a "first guess" perfect score.
    try {
      await prisma.puzzleAttempt.update({
        where: { id: attempt.id, settledAt: null, guessesUsed: attempt.guessesUsed },
        data: { guessesUsed, bestScore, guesses: JSON.stringify(guesses) },
      })
    } catch (err) {
      if (err instanceof Error && (err as { code?: string }).code === 'P2025') {
        return NextResponse.json({ error: 'CONCURRENT_GUESS' }, { status: 409 })
      }
      throw err
    }
    return NextResponse.json({
      settled: false,
      score: result.score,
      distance: result.distance === Infinity ? null : Math.round(result.distance),
      wrongFloor: result.wrongFloor,
      wrongBuilding,
      bestScore,
      guessesLeft: PUZZLE_MAX_GUESSES - guessesUsed,
    })
  }

  /* ── Settle ─────────────────────────────────────────────────────────────── */

  const now = new Date()
  const totalMs = Math.max(0, now.getTime() - attempt.startedAt.getTime())
  const assembled = attempt.assembledAt !== null
  const reward = puzzleReward(bestScore, guessesUsed, assembled)

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isBanned: true, ...STREAK_SELECT },
  })
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (user.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })

  // Quest windows have to exist before progress can be written to them: the
  // same materialisation the solo finish route needs.
  await ensureQuestWindows(userId, now)

  // Unboosted by contract: an XP potion multiplies gameplay, not daily claims.
  // The XP also earns battle-pass points. Both: lib/grants.ts.
  const grant = planGrant(userId, { coins: reward.coins, gems: reward.gems, xp: reward.xp }, await currentSeason())

  // A solved puzzle counts as activity for the one unified streak. There is
  // deliberately no separate puzzle streak: see the migration's header.
  const streakPlan = solved ? planStreakTouch(user, now) : null

  // A solved puzzle feeds the player's class; a failed one does not.
  const clan = solved ? await planClanPoints(userId, clanPoints.puzzle, now) : null

  try {
    await prisma.$transaction([
      prisma.puzzleAttempt.update({
        // `settledAt: null` in the where is the double-credit guard: a second
        // concurrent settle matches no row and throws P2025.
        // `guessesUsed` too, for the same reason as the non-settling update.
        where: { id: attempt.id, settledAt: null, guessesUsed: attempt.guessesUsed },
        data: {
          guessesUsed,
          bestScore,
          solved,
          guesses: JSON.stringify(guesses),
          settledAt: now,
          totalMs,
          coinsEarned: reward.coins,
          gemsEarned: reward.gems,
          xpEarned: reward.xp,
        },
      }),
      grant.op,
      ...(solved
        ? [
            prisma.user.update({
              where: { id: userId },
              data: {
                puzzlesSolved: { increment: 1 },
                ...(streakPlan
                  ? {
                      dailyStreak: streakPlan.streak,
                      streakLastDay: utcDayKey(now),
                      streakBest: Math.max(user.streakBest, streakPlan.streak),
                    }
                  : {}),
              },
            }),
            prisma.streakDay.createMany({
              data: [{ userId, day: utcDayKey(now), source: 'puzzle' }],
              skipDuplicates: true,
            }),
          ]
        : []),
      ...(clan?.ops ?? []),
    ])
  } catch (err) {
    if ((err as { code?: string } | null)?.code === 'P2025') {
      return NextResponse.json({ error: 'ALREADY_SETTLED' }, { status: 409 })
    }
    throw err
  }

  return NextResponse.json({
    settled: true,
    score: result.score,
    distance: result.distance === Infinity ? null : Math.round(result.distance),
    wrongFloor: result.wrongFloor,
    wrongBuilding,
    bestScore,
    solved,
    guessesLeft: 0,
    totalMs,
    reward,
    clan: clan?.clanId ? { name: clan.clanName, points: clan.points } : null,
    assembled,
    piecesPlaced: attempt.piecesPlaced,
    /** A solved day earns a crate; the client opens it through /api/chests. */
    chestAvailable: true,
    // Only now that the attempt is over.
    answer: {
      x: puzzle.panorama.x,
      y: puzzle.panorama.y,
      floor: puzzle.panorama.floor,
      building: puzzle.panorama.building,
      name: puzzle.panorama.name,
    },
    /* The whole panorama, and the window the pieces were cut from. Withheld for
       the entire run and handed over the moment it settles, which is the point
       of a daily: you find out what you were looking at. */
    reveal: buildReveal(puzzle, attempt.variant),
    bestGuess: bestGuessOf(guesses),
  })
}
