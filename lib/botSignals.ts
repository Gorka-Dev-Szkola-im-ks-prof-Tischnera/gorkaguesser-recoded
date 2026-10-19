/**
 * The pure half of bot detection: thresholds, signal types, labels and the
 * per-game checks. No database import, so the moderator panel (a client
 * component) can share the labels and types without pulling Prisma into the
 * browser bundle. The database half lives in lib/antiBot.ts.
 */

import { MAX_ROUND_SCORE } from '@/lib/constants'

export const BOT_THRESHOLDS = {
  /** A round answered this fast, server-side, and this accurately is not a person reading a panorama. */
  fastRoundMs: 2_500,
  /** 90% of a perfect round. */
  fastRoundScore: Math.round(MAX_ROUND_SCORE * 0.9),
  /** How many such rounds in one game make it a high-severity flag. */
  fastRoundsPerGame: 3,
  /** The client may report up to this much more time than the server measured (clock jitter) before it counts as forged. */
  spoofSlackMs: 2_000,
  /** Metronome: this many recent rounds with a coefficient of variation under `metronomeCv`. */
  metronomeRounds: 25,
  metronomeCv: 0.07,
  /** Only fast-ish play counts as a metronome; a slow, steady player is just steady. */
  metronomeMaxMeanMs: 9_000,
  /** Finished solo games in the last hour / the last day. */
  marathonHourGames: 40,
  marathonDayGames: 300,
} as const

export type BotSignalKind = 'fast_accurate' | 'spoofed_time' | 'metronome' | 'marathon'
export type BotSeverity = 'medium' | 'high'

export interface BotSignal {
  kind: BotSignalKind
  severity: BotSeverity
  /** Polish, for the moderator panel. */
  detail: string
  sessionId?: number
  at: string
}

export interface RoundTiming {
  roundNumber: number
  score: number
  timeTakenMs: number | null
  serverElapsedMs: number | null
}

/** Signals readable from one game alone. Pure, so it can be checked without a database. */
export function sessionSignals(rounds: RoundTiming[], sessionId: number, now: Date): BotSignal[] {
  const at = now.toISOString()
  const out: BotSignal[] = []

  const fast = rounds.filter(
    (r) => r.serverElapsedMs !== null && r.serverElapsedMs < BOT_THRESHOLDS.fastRoundMs && r.score >= BOT_THRESHOLDS.fastRoundScore,
  )
  if (fast.length >= BOT_THRESHOLDS.fastRoundsPerGame) {
    const times = fast.map((r) => `${(r.serverElapsedMs! / 1000).toFixed(1)} s`).join(', ')
    out.push({
      kind: 'fast_accurate',
      severity: 'high',
      detail: `${fast.length} rund w jednej grze na ${BOT_THRESHOLDS.fastRoundScore}+ pkt w mniej niż ${BOT_THRESHOLDS.fastRoundMs / 1000} s (${times}), licząc z ładowaniem zdjęcia.`,
      sessionId,
      at,
    })
  }

  const forged = rounds.filter(
    (r) => r.serverElapsedMs !== null && r.timeTakenMs !== null && r.timeTakenMs > r.serverElapsedMs + BOT_THRESHOLDS.spoofSlackMs,
  )
  if (forged.length > 0) {
    const r = forged[0]
    out.push({
      kind: 'spoofed_time',
      severity: 'high',
      detail: `Klient zgłosił ${(r.timeTakenMs! / 1000).toFixed(1)} s na rundę ${r.roundNumber}, a serwer zmierzył ${(r.serverElapsedMs! / 1000).toFixed(1)} s. Przeglądarka nie może tak policzyć, to podrobione żądanie.`,
      sessionId,
      at,
    })
  }

  return out
}

/** Coefficient of variation (stdev / mean) of a series, or null when it is too short or empty. */
export function coefficientOfVariation(values: number[]): number | null {
  if (values.length < 2) return null
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  if (mean <= 0) return null
  const variance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length
  return Math.sqrt(variance) / mean
}

/** Human labels for the moderator panel. */
export const BOT_SIGNAL_LABEL: Record<BotSignalKind, string> = {
  fast_accurate: 'Za szybko i za celnie',
  spoofed_time: 'Podrobiony czas rundy',
  metronome: 'Równe jak metronom',
  marathon: 'Maraton bez przerw',
}
