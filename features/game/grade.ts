import { MAX_ROUND_SCORE } from '@/lib/constants'

/**
 * The solo summary's grade: how close the game came to a perfect one,
 * judged on the average round, so a 3-round game and a 10-round game grade
 * the same way.
 *
 *   S  90% or more of the maximum   (450+ per round on average)
 *   A  75% or more                  (375+)
 *   B  50% or more                  (250+)
 *   C  below that
 */

export type GameGrade = 'S' | 'A' | 'B' | 'C'

export interface GradeInfo {
  grade: GameGrade
  /** Share of the maximum, 0 to 1. */
  share: number
  /** One short Polish line under the letter. */
  label: string
  /** Ink for the letter. */
  ink: string
  /** The splotch art behind the letter. */
  splat: 'splotchGold' | 'splotchMint' | 'splotchBlue' | 'splotchPink'
}

export const GRADE_THRESHOLDS: readonly { grade: GameGrade; min: number }[] = [
  { grade: 'S', min: 0.9 },
  { grade: 'A', min: 0.75 },
  { grade: 'B', min: 0.5 },
  { grade: 'C', min: 0 },
]

const LOOK: Record<GameGrade, Omit<GradeInfo, 'grade' | 'share'>> = {
  S: { label: 'Znasz tę szkołę na pamięć', ink: 'var(--gg-yellow)', splat: 'splotchGold' },
  A: { label: 'Świetna gra', ink: 'var(--gg-lime)', splat: 'splotchMint' },
  B: { label: 'Solidnie, coś jeszcze umyka', ink: 'var(--gg-cyan)', splat: 'splotchBlue' },
  C: { label: 'Rozejrzyj się po korytarzach', ink: 'var(--gg-pink)', splat: 'splotchPink' },
}

export function gameGrade(totalScore: number, totalRounds: number): GradeInfo {
  const max = Math.max(1, totalRounds) * MAX_ROUND_SCORE
  const share = Math.min(1, Math.max(0, totalScore / max))
  const grade = GRADE_THRESHOLDS.find((t) => share >= t.min)?.grade ?? 'C'
  return { grade, share, ...LOOK[grade] }
}
