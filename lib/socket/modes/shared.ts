import { ROUNDS_PER_GAME } from '@/lib/constants'
import { MODE_RULES, sanitizeCoopLevel, seatLimit, type ModeRules } from '@/lib/versusModes'
import type { Gamemode, RoomSettings } from '@/lib/versusTypes'
import type { PlayerState, RoomData } from '../types'
import type { GameMode, MatchOutcome } from './types'

/**
 * Hard cap on rounds for any single game. The elimination modes keep picking
 * new panoramas each round, so without a ceiling a stuck game would grow
 * room.panoramaIds, and re-arm its timer chain, forever.
 */
export const MAX_ROUNDS = 50

/** The most rounds a bot match may set (the bot ladder's own limit). */
export const BOT_MATCH_MAX_ROUNDS = 10

/**
 * The round cap players see: the rounds setting, or null when a last-seat
 * mode runs until one player is left. A fixed-length game can be short of
 * panoramas on a small database, so its cap is whatever was actually picked.
 */
export function roundCapFor(settings: Pick<RoomSettings, 'gamemode' | 'rounds'>, panoramaCount: number): number | null {
  if (MODE_RULES[settings.gamemode]?.roundsAreCap) {
    return settings.rounds > 0 ? settings.rounds : null
  }
  return Math.max(1, Math.min(settings.rounds, panoramaCount || settings.rounds))
}

/**
 * Final standings for the last-seat modes. Survival first, so an elimination
 * mode crowns the last one standing rather than whoever banked the biggest
 * total before going out:
 *
 *   1. still in the game at the end
 *   2. knocked out later (a higher `eliminatedAtRound`)
 *   3. more HP left (`health_loss`, `duel` at the round cap)
 *   4. higher total score
 *
 * In `standard` nobody is eliminated and HP never moves, so it reduces to
 * the total score.
 */
export function compareStanding(a: PlayerState, b: PlayerState): number {
  if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1
  const ar = a.eliminatedAtRound ?? 0
  const br = b.eliminatedAtRound ?? 0
  if (ar !== br) return br - ar
  if (a.hp !== b.hp) return b.hp - a.hp
  return b.score - a.score
}

/** Seats still in the match. */
export function activeSeats(room: RoomData): PlayerState[] {
  return Array.from(room.players.values()).filter((p) => !p.eliminated)
}

/** Seats held by people (bots excluded), connected or inside their grace. */
export function humanSeats(room: RoomData): PlayerState[] {
  return Array.from(room.players.values()).filter((p) => !p.bot)
}

/**
 * Settings that fit a mode. Applied on create, on every settings change and
 * to quick-match and bot-match rooms, so a client cannot talk a mode into a
 * shape it does not support (a three-seat duel, a 60 s blitz).
 */
export function normalizeForRules(settings: RoomSettings, rules: ModeRules, opts: { botMatch: boolean }): RoomSettings {
  const next: RoomSettings = { ...settings, gamemode: rules.key }
  next.maxPlayers = Math.min(rules.maxPlayers, Math.max(2, next.maxPlayers))
  if (rules.roundsAreCap) {
    next.rounds = Math.max(0, next.rounds)
  } else if (next.rounds < 1) {
    // "No cap" (0) only exists in the last-seat modes.
    next.rounds = ROUNDS_PER_GAME
  }
  if (rules.fixedTime !== undefined) {
    next.timePerRound = rules.fixedTime
    // A squeezed blitz clock would make the speed factor meaningless.
    next.guessStress = false
  }
  if (rules.coop) next.coopLevel = sanitizeCoopLevel(next.coopLevel)
  else delete next.coopLevel
  if (opts.botMatch) {
    next.maxPlayers = 2
    next.rounds = Math.min(BOT_MATCH_MAX_ROUNDS, Math.max(rules.roundsAreCap ? 0 : 1, next.rounds))
    // A rated match against a bot is decided by guesses alone.
    next.powerUps = false
  }
  return next
}

/** The generic start rule: too many seats for this mode. */
export function seatCapBlocker(room: RoomData): string | null {
  const limit = seatLimit(room.settings)
  if (room.players.size > limit) {
    const rules = MODE_RULES[room.settings.gamemode]
    return rules.maxPlayers === 2
      ? `${rules.label} jest dla dwóch graczy.`
      : `Za dużo graczy na ten tryb (najwyżej ${rules.maxPlayers}).`
  }
  return null
}

/** The default game-over rule: one seat or none left, or the cap reached. */
export function defaultGameOver(room: RoomData, round: number): boolean {
  const stillActive = activeSeats(room)
  const cap = roundCapFor(room.settings, room.panoramaIds.length)
  return stillActive.length <= 1
    || (cap !== null && round >= cap)
    || round >= MAX_ROUNDS
}

/** Winner = first in the final order, as the podium always had it. */
export function topSeatOutcome(gamemode: Gamemode, sorted: PlayerState[]): MatchOutcome {
  const winners = new Set<PlayerState>(sorted.length > 0 ? [sorted[0]] : [])
  return {
    winners,
    ladderWinners: winners,
    summary: { gamemode, winners: Array.from(winners, (p) => p.username) },
  }
}

/**
 * The parts every mode shares. A mode spreads this and overrides what it
 * changes, so the three original modes stay exactly the shape they had.
 */
export function baseMode(key: Gamemode): Omit<GameMode, 'applyRoundOutcome'> {
  const rules = MODE_RULES[key]
  return {
    key,
    rules,
    normalize: (settings, opts) => normalizeForRules(settings, rules, opts),
    startBlocker: seatCapBlocker,
    beginMatch: () => {},
    scoreRound: (base) => ({ score: base }),
    isGameOver: defaultGameOver,
    rank: compareStanding,
    finalOutcome: (_room, sorted) => topSeatOutcome(key, sorted),
    inFinalResults: () => true,
  }
}
