/**
 * The daily puzzle's rules, in one place.
 *
 * Shape of a run: a crop of a real panorama, cut into ragged pieces as if with
 * scissors, scattered across a whiteboard you can drag and pinch. Somewhere in
 * the same run you say where in the school the photo was taken — three
 * attempts, best score kept. One clock covers everything.
 *
 * ── Assembling is optional ─────────────────────────────────────────────────
 * The guess is open from the first second. Assembling is how you find out what
 * you are looking at, and it pays a bonus, but it is not a gate: a player who
 * recognises the place from two pieces has earned the right to say so.
 *
 * ── Non-goals, recorded so they stay non-goals ─────────────────────────────
 * Pieces do not rotate. It needs a third gesture on a surface that already has
 * drag, pan and pinch, and it roughly triples solve time for a daily that is
 * meant to be a coffee break.
 *
 * Rewards go through `planGrant`, which is unboosted by contract: an XP potion
 * multiplies gameplay, not daily claims. See lib/grants.ts.
 */

import { MAX_ROUND_SCORE } from '@/lib/constants'

/** A 3×3 cut. Nine pieces is short enough to be a coffee-break, long enough to bite. */
export const PUZZLE_COLS = 3
export const PUZZLE_ROWS = 3
export const PUZZLE_TILES = PUZZLE_COLS * PUZZLE_ROWS

/** Sheet edge in px. Divisible by 3 so tiles land on whole pixels. */
export const PUZZLE_SHEET_SIZE = 1008

/**
 * Smallest source crop side, in panorama pixels, that is worth cutting up.
 *
 * It is a FLOOR, not the size: the generator takes the widest square that still
 * fits inside the safe band (`lib/panoramaImage.ts`), which on the school's
 * 11904x5952 spheres is an 81 degree view. The first build took a fixed 900px
 * window out of that same panorama — 27 degrees, which on a phone is a jigsaw of
 * one locker door and no way to tell which corridor it is in. Three times wider
 * is both a better picture and a fairer guess.
 */
export const PUZZLE_MIN_CROP_SIZE = 640

/**
 * The generator's recipe number.
 *
 * Bumped whenever a change makes already-generated days worse than a fresh
 * build — the wide crop above is exactly that. `scripts/generatePuzzle.ts`
 * rebuilds a stored day whose recipe is older, so the week the scheduler has
 * already built ahead catches up on its own. A day somebody has already played
 * is left alone: swapping the board under a live attempt would strand every
 * piece the player has placed.
 */
export const PUZZLE_RECIPE = 2

/** Three attempts, as asked for. */
export const PUZZLE_MAX_GUESSES = 3

/* ── The whiteboard ────────────────────────────────────────────────────────
   Board coordinates share the unit square's scale: the solved picture occupies
   [0,1] x [0,1] and the board is bigger than that, so the scatter has somewhere
   to be. Wider than tall because screens are.
   ────────────────────────────────────────────────────────────────────────── */
export const PUZZLE_BOARD_W = 2.1
export const PUZZLE_BOARD_H = 1.6

/**
 * How close a dropped piece has to be to snap, as a fraction of the square's
 * edge. 0.045 is about 13% of a 3×3 cell: forgiving for a thumb, nowhere near
 * enough to confuse a piece with its neighbour.
 */
export const PUZZLE_SNAP_TOLERANCE = 0.045

/** How close every piece has to be for the picture to count as assembled. */
export const PUZZLE_SOLVE_TOLERANCE = 0.06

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

/**
 * What finishing the jigsaw is worth.
 *
 * Assembling used to be the gate on the guess, so it needed no reward — you
 * could not play without it. Now that the guess is open from the start, a
 * skipped jigsaw would be the optimal line and the feature would quietly become
 * a map quiz. 20% is enough to be worth the minute it takes and small enough
 * that a player who genuinely recognises the place is not punished for saying so
 * early.
 */
export const PUZZLE_ASSEMBLED_BONUS = 0.2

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
export function puzzleReward(bestScore: number, guessesUsed: number, assembled = false): PuzzleReward {
  const assembledMultiplier = assembled ? 1 + PUZZLE_ASSEMBLED_BONUS : 1

  if (bestScore < PUZZLE_SOLVE_THRESHOLD) {
    // Not solved: a consolation payment, so a genuine attempt is never worth
    // nothing, but far below a solve. Still pays the jigsaw, which was work.
    const coins = Math.round(10 * assembledMultiplier)
    return { coins, gems: 0, xp: coins }
  }

  const accuracy = Math.min(1, bestScore / MAX_ROUND_SCORE)
  const guessPenalty = 1 - 0.15 * Math.max(0, guessesUsed - 1)
  const coins = Math.round(
    (PUZZLE_BASE_COINS + PUZZLE_MAX_BONUS_COINS * accuracy) *
      Math.max(0.5, guessPenalty) *
      assembledMultiplier,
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
  if (ms == null || ms < 0) return '-'
  const total = ms / 1000
  const m = Math.floor(total / 60)
  const s = total - m * 60
  return m > 0
    ? `${m}:${s.toFixed(1).padStart(4, '0')}`
    : `${s.toFixed(1)} s`
}

/**
 * One piece, as the generator wrote it and the client draws it.
 *
 * Two coordinate spaces live here and confusing them is the bug to avoid:
 *   atlas  `ax/ay/aw/ah`, pixels inside the atlas image
 *   unit   `hx/hy/hw/hh` and `sx/sy`, fractions of the solved square's edge
 *
 * `aw === hw * sheetSize` by construction, which is what lets the client scale
 * every piece with one scalar instead of one per piece.
 */
export interface PuzzlePieceMeta {
  /** Index in the solved picture. */
  i: number
  /** Where this piece sits in the atlas, in atlas pixels. */
  ax: number
  ay: number
  aw: number
  ah: number
  /** Where it belongs: bounding-box top-left, in unit coordinates. */
  hx: number
  hy: number
  hw: number
  hh: number
  /** Where it starts, in board coordinates. */
  sx: number
  sy: number
  /** The ragged outline as `clip-path: polygon()` percentages of the element box. */
  poly: number[]
}

export interface XY {
  x: number
  y: number
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export interface SolveState {
  /** The offset of the assembled picture from its home frame. */
  dx: number
  dy: number
  placed: number
  solved: boolean
}

/**
 * How assembled the board is.
 *
 * Deliberately **translation-invariant**: a correctly assembled picture counts
 * wherever on the board it happens to sit. Requiring the player to land it on an
 * absolute frame would be a fight with the pan — you would assemble the photo
 * perfectly, off to one side, and be told you had not.
 *
 * The reference offset is the MEDIAN of the per-piece offsets, not the mean. One
 * piece still parked in a corner would drag a mean far enough to un-solve the
 * eight that are right; a median ignores it.
 *
 * Shared with `/api/puzzle/assemble`, which re-checks the arrangement rather
 * than taking the client's word for it.
 */
export function solveState(
  pos: XY[],
  home: XY[],
  tolerance: number = PUZZLE_SOLVE_TOLERANCE,
): SolveState {
  if (pos.length === 0 || pos.length !== home.length) {
    return { dx: 0, dy: 0, placed: 0, solved: false }
  }
  const dx = median(pos.map((p, i) => p.x - home[i].x))
  const dy = median(pos.map((p, i) => p.y - home[i].y))
  const off = pos.map((p, i) => Math.hypot(p.x - home[i].x - dx, p.y - home[i].y - dy))
  return {
    dx,
    dy,
    placed: off.filter((d) => d <= tolerance).length,
    solved: off.every((d) => d <= tolerance),
  }
}

/** A piece's home box: where it belongs, and how big it is. */
export interface HomeBox extends XY {
  w: number
  h: number
}

/**
 * Where the pieces start.
 *
 * A shuffled coarse lattice with a little jitter, rather than uniform random:
 * pure random piles pieces on top of each other, and a piece hidden underneath
 * another is not a puzzle, it is a bug report.
 *
 * Every position is clamped so the piece's whole bounding box lands on the
 * board. Without that the jitter can push a piece to a negative coordinate and
 * it opens half off the left edge — reachable, since the board pans, but it
 * reads as a rendering fault.
 *
 * Rejects a layout that already reads as assembled, the same way
 * `buildScrambledSheet` rejects the identity permutation.
 */
export function scatterPositions(
  count: number,
  home: HomeBox[],
  rnd: () => number,
  boardW: number = PUZZLE_BOARD_W,
  boardH: number = PUZZLE_BOARD_H,
): XY[] {
  const cols = Math.ceil(Math.sqrt(count))
  const rows = Math.ceil(count / cols)
  const cellW = boardW / cols
  const cellH = boardH / rows

  const clamp = (v: number, max: number) => Math.min(Math.max(0, v), Math.max(0, max))

  for (let attempt = 0; attempt < 8; attempt++) {
    const slots = Array.from({ length: cols * rows }, (_, i) => i)
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1))
      ;[slots[i], slots[j]] = [slots[j], slots[i]]
    }

    const out: XY[] = []
    for (let i = 0; i < count; i++) {
      const slot = slots[i]
      const box = home[i]
      out.push({
        x: clamp((slot % cols) * cellW + rnd() * Math.max(0, cellW - box.w), boardW - box.w),
        y: clamp(Math.floor(slot / cols) * cellH + rnd() * Math.max(0, cellH - box.h), boardH - box.h),
      })
    }

    // A scatter that is already two pieces from solved is not a scatter.
    if (solveState(out, home).placed < 2) return out
  }

  // Eight rejected layouts in a row is not credible, but fall through rather
  // than loop forever — the generator's caller has a panorama to get on with.
  return home.map((box, i) => ({
    x: clamp(((i * 0.37) % 1) * boardW, boardW - box.w),
    y: clamp(((i * 0.61) % 1) * boardH, boardH - box.h),
  }))
}
