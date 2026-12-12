import { isGamemode, type Gamemode, type RoomSettings } from '@/lib/versusTypes'
import { bestScoreMode } from './bestScore'
import { blitzMode } from './blitz'
import { classTeamsMode } from './classTeams'
import { coopMode } from './coop'
import { duelMode } from './duel'
import { healthLossMode } from './healthLoss'
import { standardMode } from './standard'
import { suddenDeathMode } from './suddenDeath'
import type { GameMode } from './types'

/**
 * Every versus mode by its wire key. `Record<Gamemode, ...>` makes a mode
 * added to GAMEMODES (lib/versusTypes.ts) a compile error until it has a
 * strategy here.
 */
export const MODES: Record<Gamemode, GameMode> = {
  standard: standardMode,
  health_loss: healthLossMode,
  best_score: bestScoreMode,
  duel: duelMode,
  blitz: blitzMode,
  class_teams: classTeamsMode,
  coop: coopMode,
  sudden_death: suddenDeathMode,
}

/** The strategy for a room's mode; anything unknown plays as Klasyk. */
export function getMode(gamemode: unknown): GameMode {
  return isGamemode(gamemode) ? MODES[gamemode] : MODES.standard
}

/** Settings as the room's mode allows them (fixed blitz clock, two-seat duel, ...). */
export function normalizeSettings(settings: RoomSettings, opts: { botMatch: boolean } = { botMatch: false }): RoomSettings {
  return getMode(settings.gamemode).normalize(settings, opts)
}

export type { GameMode, MatchOutcome, RoundContext, ScoredSeat } from './types'
