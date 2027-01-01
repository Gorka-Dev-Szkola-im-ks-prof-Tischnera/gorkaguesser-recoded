import { MAX_ROUND_SCORE, MAX_SCORE_DISTANCE_PX, COINS_PER_SCORE_POINT, XP_PER_COIN, MAP_PIXELS_PER_METER, type PlanSpot } from './constants'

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

/**
 * What one guess is worth. A guess on the wrong floor earns nothing however
 * close it lands, and the other building is a wrong floor too: the school and
 * the gym share one set of pixels, so without the building a photo from the
 * gym would pay for a pin in the school.
 */
export function calculateRoundScore(
  guess: PlanSpot,
  answer: PlanSpot,
  validFloors?: number[],
  tighterGuess?: boolean,
): { score: number; distance: number; wrongFloor: boolean } {
  const acceptedFloors = validFloors && validFloors.length > 0 ? validFloors : [answer.floor]
  if (guess.building !== answer.building || !acceptedFloors.includes(guess.floor)) {
    return { score: 0, distance: Infinity, wrongFloor: true }
  }
  const perfectRadius = tighterGuess ? PERFECT_RADIUS_TIGHT_PX : PERFECT_RADIUS_PX
  const raw = Math.sqrt((guess.x - answer.x) ** 2 + (guess.y - answer.y) ** 2)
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
