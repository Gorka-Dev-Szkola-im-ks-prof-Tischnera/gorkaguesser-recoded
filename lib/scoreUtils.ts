import { MAX_ROUND_SCORE, MAX_SCORE_DISTANCE_PX, COINS_PER_SCORE_POINT, XP_PER_COIN, MAP_PIXELS_PER_METER } from './constants'

/**
 * Radius around the correct spot that still scores as a perfect hit, in
 * original map pixels. Anything inside it is treated as distance 0.
 *
 * Exported because more than one feature scores against this curve — if a copy
 * of these numbers drifts, guesses silently score differently in each place.
 */
export const PERFECT_RADIUS_PX = 30
/** The tighter perfect radius used when a round asks for a precise guess. */
export const PERFECT_RADIUS_TIGHT_PX = 15

export function calculateRoundScore(
  guessedFloor: number,
  guessedX: number,
  guessedY: number,
  correctFloor: number,
  correctX: number,
  correctY: number,
  validFloors?: number[],
  tighterGuess?: boolean,
): { score: number; distance: number; wrongFloor: boolean } {
  const acceptedFloors = validFloors && validFloors.length > 0 ? validFloors : [correctFloor]
  if (!acceptedFloors.includes(guessedFloor)) {
    return { score: 0, distance: Infinity, wrongFloor: true }
  }
  const perfectRadius = tighterGuess ? PERFECT_RADIUS_TIGHT_PX : PERFECT_RADIUS_PX
  const raw = Math.sqrt((guessedX - correctX) ** 2 + (guessedY - correctY) ** 2)
  const distance = Math.max(0, raw - perfectRadius)
  const accuracy = Math.max(0, 1 - distance / MAX_SCORE_DISTANCE_PX)
  const score = Math.round(accuracy * MAX_ROUND_SCORE)
  return { score, distance: raw, wrongFloor: false }
}

/**
 * A scoring distance, which is in floor-plan pixels, as whole metres.
 *
 * Every "X m od celu" label goes through here. Solo and the guest game used to
 * print raw pixels with a "px" unit, and versus printed the same pixels with
 * an "m" unit, so a 10 m miss read as "250 m". One helper, one unit.
 */
export function distanceToMeters(px: number): number {
  return Math.round(px / MAP_PIXELS_PER_METER)
}

/** `distanceToMeters` as a label, e.g. "12 m". */
export function formatDistance(px: number): string {
  return `${distanceToMeters(px)} m`
}

export function coinsFromScore(totalScore: number): number {
  return Math.round(totalScore * COINS_PER_SCORE_POINT)
}

export function xpFromCoins(coins: number): number {
  return Math.round(coins * XP_PER_COIN)
}

export function scoreColor(score: number): string {
  if (score >= 400) return 'text-emerald-400'
  if (score >= 200) return 'text-yellow-400'
  return 'text-rose-400'
}
