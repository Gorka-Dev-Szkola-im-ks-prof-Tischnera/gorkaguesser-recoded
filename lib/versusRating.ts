import { expectedScore, kFactor } from '@/lib/bots/elo'

/**
 * The rating for quick matches between two people: the numbers and the maths,
 * no database.
 *
 * It uses the formula of the bot ladder (lib/bots/elo.ts) with one change: a
 * loss takes less than the same win gives. The rating exists to pair players of
 * a similar level and players do not see it, so it must not reach an API
 * payload, a socket event or a leaderboard.
 */

/* ------------------------------------------------------------ the numbers -- */

/**
 * Everyone starts here. A new account gets this from the DATABASE, as the
 * default of `User.quickRating`; the code uses the constant when a rating cannot
 * be read. So a new start value needs a migration that changes that default, and
 * this line. quickRatingHeadless.ts fails if the two differ.
 */
export const QUICK_RATING_START = 1000

/** Nobody drops below this. */
export const QUICK_RATING_FLOOR = 100

/**
 * A change that goes down is multiplied by this; one that goes up stays whole.
 * Between equals a win is +16 and a loss -12 in the first 15 matches (K 32),
 * then +12 and -9 (K 24). So winning 3 matches in 7 is enough to stand still.
 *
 * That is about ONE player's wins and losses. Over both players of a match no
 * points are ever lost and usually some are added, 4 or 3 between equals. Nothing
 * is added when somebody past those 15 matches beats somebody new (32 x 0.75 is
 * 24), or when the win is worth so little that both sides round to the same
 * number. So the average rating of active players rises for as long as they play.
 * That is wanted (it should be easy to earn), but it means a rating says a little
 * about how much somebody plays, too.
 */
export const QUICK_LOSS_FACTOR = 0.75

/**
 * How far apart two ratings may be for the quick match queue to pair them, by
 * how long the player who waited longer has been there (quickPairing.ts). On
 * this scale 100 points mean the better one wins about 64 of 100 matches, 200
 * about 76 and 400 about 91.
 *
 * The last step lets anyone in and has to stay well under the 25 s after which
 * a bot is offered (QUICK_MATCH_TIMEOUT_MS in lib/socket/roomState.ts), so that
 * two people in a queue always get each other.
 */
export const QUICK_WINDOWS: ReadonlyArray<{ afterMs: number; within: number }> = [
  { afterMs: 0, within: 100 },
  { afterMs: 5_000, within: 200 },
  { afterMs: 10_000, within: 400 },
  { afterMs: 15_000, within: Infinity },
]

/** How often a queue with two or more people in it is looked at again. */
export const QUICK_LOOK_AGAIN_MS = 1_000

/** The wait after a pairing that failed because there was no panorama to play. */
export const QUICK_NO_PANORAMA_WAIT_MS = 5_000

/** How often a minute one account may have its rating read by joining the queue. */
export const QUICK_RATING_READS_PER_MINUTE = 30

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
