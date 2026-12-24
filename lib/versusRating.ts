import { ELO_FLOOR, ELO_START, expectedScore, kFactor } from '@/lib/bots/elo'

/**
 * The rating for quick matches between two people: maths only, no database.
 *
 * It uses the formula of the bot ladder (lib/bots/elo.ts) with one change: a
 * loss takes less than the same win gives. The rating exists to pair players of
 * a similar level and players do not see it, so it must not reach an API
 * payload, a socket event or a leaderboard.
 */

/* ------------------------------------------------- the numbers, all of them */

/** Everyone starts here, the same as on the bot ladder. */
export const QUICK_RATING_START = ELO_START

/** Nobody drops below this. */
export const QUICK_RATING_FLOOR = ELO_FLOOR

/**
 * A change that goes down is multiplied by this; one that goes up stays whole.
 * Between equals a win is +16 and a loss -12 in the first 15 matches (K 32),
 * then +12 and -9 (K 24). So winning 3 matches in 7 is enough to stand still.
 *
 * Every decided match therefore adds points, and the average rating of active
 * players rises for as long as they play. That is wanted (it should be easy to
 * earn), but it means a rating says a little about how much somebody plays, too.
 */
export const QUICK_LOSS_FACTOR = 0.75

/* ------------------------------------------------------------------ maths -- */

/** Who won, from player A's side: 1 A won, 0.5 a draw, 0 B won. */
export type QuickScore = 1 | 0.5 | 0

export interface RatedPlayer {
  rating: number
  /** Rated quick matches played before this one. Decides the K factor. */
  matches: number
}

function ratingAfter(player: RatedPlayer, opponentRating: number, score: QuickScore): number {
  const change = kFactor(player.matches) * (score - expectedScore(player.rating, opponentRating))
  const eased = change < 0 ? change * QUICK_LOSS_FACTOR : change
  return Math.max(QUICK_RATING_FLOOR, Math.round(player.rating + eased))
}

/** Both new ratings after one match. Each side is worked out from the ratings before it. */
export function rateQuickMatch(a: RatedPlayer, b: RatedPlayer, scoreA: QuickScore): { a: number; b: number } {
  const scoreB = (1 - scoreA) as QuickScore
  return { a: ratingAfter(a, b.rating, scoreA), b: ratingAfter(b, a.rating, scoreB) }
}
