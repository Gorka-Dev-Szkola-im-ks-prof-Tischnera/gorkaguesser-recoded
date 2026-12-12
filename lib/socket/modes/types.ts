import type { ModeRules } from '@/lib/versusModes'
import type {
  Gamemode,
  MatchSummary,
  PlayerRoundResult,
  RoomSettings,
  RoundModeInfo,
} from '@/lib/versusTypes'
import type { PlayerState, RoomData } from '../types'

/**
 * One versus mode as a strategy.
 *
 * The round engine (engine.ts) and the match finish (matchFinish.ts) know
 * nothing about any particular mode: they score every guess with
 * `calculateRoundScore`, then hand the round to the mode, and at the end ask
 * the mode who won. Adding a mode is one file in this folder, an entry in
 * MODE_RULES (lib/versusModes.ts) and one line in the registry (index.ts).
 *
 * Pure: no socket.io, no Prisma. That is what lets dev/parity.ts and
 * dev/strategies.ts drive it with scripted rounds.
 */
export interface GameMode {
  key: Gamemode
  /**
   * The mode as data: settings it shows and their defaults, min/max seats,
   * bot and quick-match support, teams, gem bonus, the Polish rule line.
   */
  rules: ModeRules
  /** Fit settings to the mode: fixed round length, seat cap, rounds floor. */
  normalize(settings: RoomSettings, opts: { botMatch: boolean }): RoomSettings
  /** Why the lobby cannot start in this mode yet (Polish), or null. */
  startBlocker(room: RoomData): string | null
  /** Round one is about to start: reset this mode's per-match state. */
  beginMatch(room: RoomData): void
  /** Points a guess earns in this mode, from `calculateRoundScore`'s points. */
  scoreRound(base: number, player: PlayerState, room: RoomData): { score: number; timeFactor?: number }
  /**
   * Everyone is scored: apply HP loss, eliminations, team totals. Returns the
   * round in the mode's own terms for the results screen.
   */
  applyRoundOutcome(ctx: RoundContext): RoundModeInfo
  /** Is the match over after `round`? */
  isGameOver(room: RoomData, round: number): boolean
  /** Final order, best first (an Array.sort comparator). */
  rank(a: PlayerState, b: PlayerState, room: RoomData): number
  /** Who won, given the seats in final order. */
  finalOutcome(room: RoomData, sorted: PlayerState[]): MatchOutcome
  /** Seats listed on the podium and paid (`coop` leaves Węglarz out). */
  inFinalResults(p: PlayerState): boolean
}

export interface ScoredSeat {
  player: PlayerState
  /** `calculateRoundScore`'s points, before any mode factor. */
  base: number
  /** What the round adds to the seat's total. */
  score: number
  distance: number | null
  wrongFloor: boolean
  guessed: boolean
  timeFactor?: number
}

export interface RoundContext {
  room: RoomData
  round: number
  /** Seats that were still in when the round started, in seat order. */
  active: PlayerState[]
  /** Every active seat's round, by username. */
  scored: Map<string, ScoredSeat>
  /** Knock a seat out in this round (idempotent). */
  eliminate(p: PlayerState): void
  /**
   * Take `amount` HP from a seat (never below 0) and return what it actually
   * lost. Every HP loss goes through here, so an armed Tarcza (power-ups)
   * can take the hit instead: then nothing is lost and 0 comes back.
   */
  damage(p: PlayerState, amount: number): number
  /** Extra fields for this seat's row in `round_results`. */
  note(p: PlayerState, extra: Partial<PlayerRoundResult>): void
}

export interface MatchOutcome {
  /**
   * Seats that won in the mode's terms: the WIN stamp, the class bonus
   * (clanPoints.versus) and a winners-only gem bonus follow this.
   */
  winners: Set<PlayerState>
  /**
   * Seats credited a versus win (`wins`, `versusWins`, the quest `won`
   * flag). The same as `winners` except in `coop`, where beating a bot
   * together is not a win over people.
   */
  ladderWinners: Set<PlayerState>
  summary: MatchSummary
}
