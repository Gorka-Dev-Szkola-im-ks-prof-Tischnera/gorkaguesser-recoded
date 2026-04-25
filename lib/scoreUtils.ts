import { MAX_ROUND_SCORE, MAX_SCORE_DISTANCE_PX, COINS_PER_SCORE_POINT, XP_PER_COIN } from './constants'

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
  const PERFECT_RADIUS_PX = tighterGuess ? 15 : 30
  const raw = Math.sqrt((guessedX - correctX) ** 2 + (guessedY - correctY) ** 2)
  const distance = Math.max(0, raw - PERFECT_RADIUS_PX)
  const accuracy = Math.max(0, 1 - distance / MAX_SCORE_DISTANCE_PX)
  const score = Math.round(accuracy * MAX_ROUND_SCORE)
  return { score, distance: raw, wrongFloor: false }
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
