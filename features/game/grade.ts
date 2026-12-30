import { MAX_ROUND_SCORE } from '@/lib/constants'

/**
 * The grade of a finished game: how close it came to a perfect one, judged on the average round, so three rounds and ten grade the same way.
 *
 *   S  90% or more of the maximum   (450+ a round on average)
 *   A  75% or more                  (375+)
 *   B  50% or more                  (250+)
 *   C  below that
 */

export type GameGrade = 'S' | 'A' | 'B' | 'C'

export interface GradeInfo {
  grade: GameGrade
  /** Share of the maximum, 0 to 1. */
  share: number
  /** One short line under the letter. */
  label: string
  /** The letter's colour. On a page the class `g-S` does it; this is for the picture that is painted. */
  ink: string
  /** The paint behind the letter, for the same picture. */
  splat: string
  /** What the player says about it in the bubble. */
  says: readonly string[]
}

export const GRADE_THRESHOLDS: readonly { grade: GameGrade; min: number }[] = [
  { grade: 'S', min: 0.9 },
  { grade: 'A', min: 0.75 },
  { grade: 'B', min: 0.5 },
  { grade: 'C', min: 0 },
]

const splash = (colour: string) => `/gg/r/splash/splotch-${colour}.png`

const LOOK: Record<GameGrade, Omit<GradeInfo, 'grade' | 'share'>> = {
  S: { label: 'Znasz tę szkołę na pamięć', ink: '#ffd02e', splat: splash('gold'), says: ['Znam tę szkołę lepiej niż woźny.', 'Mapa? Ja jestem mapą.', 'Pytajcie mnie o drogę.'] },
  A: { label: 'Świetna gra', ink: '#8fd41f', splat: splash('mint'), says: ['Prawie idealnie. Kto mnie przebije?', 'Jedna runda uciekła, reszta w punkt.', 'Podium już na mnie czeka.'] },
  B: { label: 'Solidnie, coś jeszcze umyka', ink: '#22c9e0', splat: splash('blue'), says: ['Parę korytarzy mi się zlało.', 'Połowa szkoły ogarnięta.', 'Jeszcze dwa okienka i znam każdy kąt.'] },
  C: { label: 'Rozejrzyj się po korytarzach', ink: '#ff3d9a', splat: splash('pink'), says: ['Kto przestawił ściany?', 'To na pewno było u nas?', 'Idę na spacer po korytarzach.'] },
}

export function gameGrade(totalScore: number, totalRounds: number): GradeInfo {
  const max = Math.max(1, totalRounds) * MAX_ROUND_SCORE
  const share = Math.min(1, Math.max(0, totalScore / max))
  const grade = GRADE_THRESHOLDS.find((t) => share >= t.min)?.grade ?? 'C'
  return { grade, share, ...LOOK[grade] }
}
