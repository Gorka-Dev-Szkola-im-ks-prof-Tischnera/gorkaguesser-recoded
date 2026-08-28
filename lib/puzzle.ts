/**
 * The daily puzzle's rules, in one place.
 *
 * Shape of a run: assemble a scrambled 3×3 crop of a real panorama against the
 * clock, then guess where in the school it was taken — three attempts, best
 * score kept. The clock covers the whole run, so a fast assembler with a bad eye
 * and a slow assembler with a good one both have something to work with.
 *
 * Rewards go through `planGrant`, which is unboosted by contract: an XP potion
 * multiplies gameplay, not daily claims. See lib/grants.ts.
 */

import { MAX_ROUND_SCORE } from '@/lib/constants'

/** A 3×3 board. Nine tiles is short enough to be a coffee-break, long enough to bite. */
export const PUZZLE_COLS = 3
export const PUZZLE_ROWS = 3
export const PUZZLE_TILES = PUZZLE_COLS * PUZZLE_ROWS

/** Sheet edge in px. Divisible by 3 so tiles land on whole pixels. */
export const PUZZLE_SHEET_SIZE = 1008

/** Source crop side, in panorama pixels, before it is resized to the sheet. */
export const PUZZLE_CROP_SIZE = 900

/** Three attempts, as asked for. */
export const PUZZLE_MAX_GUESSES = 3

/**
 * Rewards.
 *
 * Tuned against the daily chest (wood tier, ~96 coins expected): a solved puzzle
 * should feel comparable, not better — otherwise the chest becomes the thing you
 * skip. A perfect first-guess solve pays 150; a third-guess scrape pays 30.
 */
export const PUZZLE_BASE_COINS = 30
export const PUZZLE_MAX_BONUS_COINS = 120
export const PUZZLE_GEMS_ON_PERFECT = 3

/** The score at or above which the day counts as "solved". */
export const PUZZLE_SOLVE_THRESHOLD = 250

/** Perfect enough to pay gems: essentially the right spot. */
export const PUZZLE_PERFECT_THRESHOLD = 480

export interface PuzzleReward {
  coins: number
  gems: number
  xp: number
}

/**
 * What a settled attempt pays.
 *
 * Scaled by accuracy and lightly penalised per extra guess, so the three
 * attempts are a safety net rather than three free rolls.
 */
export function puzzleReward(bestScore: number, guessesUsed: number): PuzzleReward {
  if (bestScore < PUZZLE_SOLVE_THRESHOLD) {
    // Not solved: a consolation payment, so a genuine attempt is never worth
    // nothing, but far below a solve.
    return { coins: 10, gems: 0, xp: 10 }
  }

  const accuracy = Math.min(1, bestScore / MAX_ROUND_SCORE)
  const guessPenalty = 1 - 0.15 * Math.max(0, guessesUsed - 1)
  const coins = Math.round(
    (PUZZLE_BASE_COINS + PUZZLE_MAX_BONUS_COINS * accuracy) * Math.max(0.5, guessPenalty),
  )

  return {
    coins,
    gems: bestScore >= PUZZLE_PERFECT_THRESHOLD && guessesUsed === 1 ? PUZZLE_GEMS_ON_PERFECT : 0,
    // XP mirrors coins, matching XP_PER_COIN across the rest of the economy.
    xp: coins,
  }
}

/** `92300` → `1:32.3`. Used on the scoreboard and the result card. */
export function formatPuzzleTime(ms: number | null | undefined): string {
  if (ms == null || ms < 0) return '—'
  const total = ms / 1000
  const m = Math.floor(total / 60)
  const s = total - m * 60
  return m > 0
    ? `${m}:${s.toFixed(1).padStart(4, '0')}`
    : `${s.toFixed(1)} s`
}

/** Where a tile belongs, given the scramble the server generated. */
export interface PuzzleBoardState {
  /** `slots[i]` is the source-tile index currently shown in position `i`. */
  slots: number[]
  moveCount: number
}

/** True once every tile sits in its own place. */
export function isSolved(slots: number[]): boolean {
  return slots.every((tile, position) => tile === position)
}

/**
 * The board a player starts from.
 *
 * `permutation[i]` is the source tile the server baked into sheet position `i`,
 * so showing sheet position `i` in slot `i` starts the player exactly at the
 * scramble — and solving means dragging each tile back to `permutation[i]`.
 */
export function initialSlots(permutation: number[]): number[] {
  return [...permutation]
}
