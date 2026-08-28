/**
 * The rating maths for the bot ladder.
 *
 * Standard Elo. The bots have fixed ratings and never move, so only the player's
 * rating updates — which makes this a rating *ladder* against a fixed yardstick
 * rather than a two-sided pool, and means a bot's number stays a promise about
 * how hard it is.
 *
 * Deliberately separate from every human statistic. `versusWins`,
 * `versusWinStreak` and versus quest credit are untouched by a bot match, so
 * farming bekier all afternoon cannot move a leaderboard that is supposed to
 * record beating people.
 */

/** Everyone starts here — squarely between mierzwa and wąchała. */
export const ELO_START = 1000

/** Nobody drops below this; a floor keeps a bad run from becoming unrecoverable. */
export const ELO_FLOOR = 100

/**
 * Provisional K while the ladder is still working out where you belong, then a
 * calmer one. 32/24 is the familiar chess.com-ish shape and moves a new player
 * to roughly the right rung inside a dozen games.
 */
export const K_PROVISIONAL = 32
export const K_SETTLED = 24
export const PROVISIONAL_MATCHES = 15

export type MatchResult = 'win' | 'loss' | 'draw' | 'forfeit'

/** Expected score for A against B — the logistic Elo curve. */
export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + 10 ** ((ratingB - ratingA) / 400))
}

/** The scalar Elo wants: 1 for a win, 0.5 for a draw, 0 otherwise. */
function outcomeValue(result: MatchResult): number {
  if (result === 'win') return 1
  if (result === 'draw') return 0.5
  return 0
}

export function kFactor(matchesPlayed: number): number {
  return matchesPlayed < PROVISIONAL_MATCHES ? K_PROVISIONAL : K_SETTLED
}

export interface EloUpdate {
  before: number
  after: number
  delta: number
}

/**
 * Apply one result.
 *
 * A forfeit — the player walked out mid-match — counts as a loss. That is the
 * chess.com behaviour and it is the only thing that stops "quit before losing"
 * being a free way to protect a rating.
 */
export function applyElo(
  playerElo: number,
  botElo: number,
  result: MatchResult,
  matchesPlayed: number,
): EloUpdate {
  const k = kFactor(matchesPlayed)
  const expected = expectedScore(playerElo, botElo)
  const raw = playerElo + k * (outcomeValue(result) - expected)
  const after = Math.max(ELO_FLOOR, Math.round(raw))
  return { before: playerElo, after, delta: after - playerElo }
}

/* ------------------------------------------------------------- rewards ---- */

/**
 * Bot matches pay ELO plus a modest amount of currency — enough to be a reason
 * to play, not enough to make the ladder a better coin farm than the game.
 *
 * They never touch `versusWins`, `versusWinStreak` or versus quest progress.
 */
export const BOT_PAID_MATCHES_PER_DAY = 5

/** Coins for a win against a bot of this rating. Caps out at 80. */
export function botWinCoins(botElo: number): number {
  return Math.min(80, 20 + Math.floor(botElo / 50))
}

/** A loss still pays a token amount, so a hard bot is worth attempting. */
export const BOT_LOSS_COINS = 5

export interface BotPayout {
  coins: number
  xp: number
}

/**
 * What a settled match pays.
 *
 * `paidMatchesToday` is the number of bot matches that have ALREADY paid today;
 * past the cap the ladder still moves but the currency stops, which is what
 * keeps a grind from being worth more than playing the actual game.
 */
export function botPayout(
  botElo: number,
  result: MatchResult,
  paidMatchesToday: number,
): BotPayout {
  if (paidMatchesToday >= BOT_PAID_MATCHES_PER_DAY) return { coins: 0, xp: 0 }
  const coins = result === 'win' ? botWinCoins(botElo) : BOT_LOSS_COINS
  // XP mirrors coins, matching XP_PER_COIN elsewhere in the economy.
  return { coins, xp: coins }
}

/** Rank label shown beside a rating. */
export function eloTitle(elo: number): string {
  if (elo < 400) return 'Nowicjusz'
  if (elo < 800) return 'Uczeń'
  if (elo < 1200) return 'Bywalec'
  if (elo < 1600) return 'Znawca korytarzy'
  if (elo < 2000) return 'Kartograf'
  if (elo < 2400) return 'Weteran'
  if (elo < 2800) return 'Mistrz Górki'
  return 'Legenda'
}

/** 1–5, for the chevron insignia beside a profile rating. */
export function eloChevron(elo: number): number {
  if (elo < 600) return 1
  if (elo < 1200) return 2
  if (elo < 1800) return 3
  if (elo < 2400) return 4
  return 5
}
