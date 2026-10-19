import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/lib/generated/prisma/client'
import {
  BOT_THRESHOLDS, coefficientOfVariation, sessionSignals,
  type BotSeverity, type BotSignal, type RoundTiming,
} from '@/lib/botSignals'


/**
 * Bot detection for solo games.
 *
 * Detection only raises a BotFlag for a moderator. It never bans by itself:
 * the ban, and its cascade to confirmed alts, is the moderator's call through
 * /api/moderate/users/[id]/bot-ban. What a flag does on its own is narrow: an
 * open high-severity flag stops the player feeding their class
 * (`planClanPoints`), so a script cannot carry a class while it waits for review.
 *
 * Every signal is built on the server's own clock. `GameRound.serverElapsedMs`
 * runs from the moment the server handed out a round (the previous guess's
 * response, or the session start for round 1) to the moment the guess arrived.
 * It includes the result screen and the image load, so it is always LONGER
 * than the real thinking time, which makes "too fast" a safe conclusion and
 * "client says it took longer than the server saw" an impossible one.
 */

/** How long a dismissed flag keeps its signal kinds from re-opening one. */
const DISMISS_QUIET_MS = 7 * 86_400_000

/** Signals that need the player's recent history. */
async function historySignals(userId: number, now: Date): Promise<BotSignal[]> {
  const at = now.toISOString()
  const out: BotSignal[] = []

  const recent = await prisma.gameRound.findMany({
    where: { session: { userId }, serverElapsedMs: { not: null } },
    orderBy: { id: 'desc' },
    take: BOT_THRESHOLDS.metronomeRounds,
    select: { serverElapsedMs: true },
  })
  if (recent.length >= BOT_THRESHOLDS.metronomeRounds) {
    const times = recent.map((r) => r.serverElapsedMs!)
    const mean = times.reduce((a, b) => a + b, 0) / times.length
    const cv = coefficientOfVariation(times)
    if (cv !== null && cv < BOT_THRESHOLDS.metronomeCv && mean < BOT_THRESHOLDS.metronomeMaxMeanMs) {
      out.push({
        kind: 'metronome',
        severity: 'medium',
        detail: `Ostatnie ${times.length} rund prawie równo co ${(mean / 1000).toFixed(1)} s (rozrzut ${(cv * 100).toFixed(1)}%). Ludzie tak równo nie grają.`,
        at,
      })
    }
  }

  const hourAgo = new Date(now.getTime() - 3_600_000)
  const dayAgo = new Date(now.getTime() - 86_400_000)
  const [lastHour, lastDay] = await Promise.all([
    prisma.gameSession.count({ where: { userId, status: 'completed', completedAt: { gte: hourAgo } } }),
    prisma.gameSession.count({ where: { userId, status: 'completed', completedAt: { gte: dayAgo } } }),
  ])
  if (lastHour >= BOT_THRESHOLDS.marathonHourGames || lastDay >= BOT_THRESHOLDS.marathonDayGames) {
    out.push({
      kind: 'marathon',
      severity: 'medium',
      detail: `${lastHour} gier solo w ostatniej godzinie, ${lastDay} w ostatniej dobie.`,
      at,
    })
  }

  return out
}

/**
 * Merge new evidence into the player's open flag, or open one. One open flag
 * per player keeps the moderator queue to one row per suspect, however many
 * games the script plays before somebody looks.
 */
export async function recordBotSignals(userId: number, incoming: BotSignal[], now: Date): Promise<void> {
  if (incoming.length === 0) return

  // A moderator who dismissed a flag has already looked at that behaviour. The
  // same kinds stay quiet for a week, otherwise a player who simply plays a
  // lot would be back in the queue one game after being cleared.
  const recentlyCleared = await prisma.botFlag.findFirst({
    where: { userId, status: 'dismissed', reviewedAt: { gte: new Date(now.getTime() - DISMISS_QUIET_MS) } },
    orderBy: { reviewedAt: 'desc' },
    select: { signals: true },
  })
  const clearedKinds = new Set(
    (Array.isArray(recentlyCleared?.signals) ? (recentlyCleared!.signals as unknown as BotSignal[]) : []).map((s) => s.kind),
  )
  const signals = incoming.filter((s) => !clearedKinds.has(s.kind))
  if (signals.length === 0) return

  const severity: BotSeverity = signals.some((s) => s.severity === 'high') ? 'high' : 'medium'
  const open = await prisma.botFlag.findFirst({
    where: { userId, status: 'open' },
    orderBy: { id: 'desc' },
    select: { id: true, severity: true, signals: true },
  })

  if (open) {
    const previous = Array.isArray(open.signals) ? (open.signals as unknown as BotSignal[]) : []
    await prisma.botFlag.update({
      where: { id: open.id },
      data: {
        // Keep the newest 30 so a long-running script cannot grow one row forever.
        signals: [...previous, ...signals].slice(-30) as unknown as Prisma.InputJsonValue,
        severity: open.severity === 'high' ? 'high' : severity,
        hits: { increment: 1 },
        lastSeenAt: now,
      },
    })
    return
  }

  await prisma.botFlag.create({
    data: {
      userId,
      severity,
      signals: signals as unknown as Prisma.InputJsonValue,
      lastSeenAt: now,
    },
  })
}

/**
 * Run every check for a solo game that just finished. Called after the finish
 * transaction commits; it never throws, because a detection hiccup must not
 * cost the player the result screen they already earned.
 */
export async function analyseSoloGame(userId: number, sessionId: number, rounds: RoundTiming[], now: Date = new Date()): Promise<void> {
  try {
    const signals = [...sessionSignals(rounds, sessionId, now), ...(await historySignals(userId, now))]
    await recordBotSignals(userId, signals, now)
  } catch {
    /* detection is best-effort */
  }
}
