import type { ModifierKey } from '@/lib/gameSettings'
import type { PlayerFinalResult, VersusPlayer } from '@/lib/versusTypes'

/**
 * A player in the room IS the server's broadcast shape.
 *
 * This was a hand-copied interface, and it had already drifted: it was missing
 * `disconnected`, `isBot` and `botKey`, so the page could not tell a bot from a
 * person and offered to kick one. Aliasing the shared contract is what stops
 * that happening a third time — `PodiumEntry` below has the same story.
 */
export type Player = VersusPlayer

export interface RoomSettings {
  gamemode: 'standard' | 'health_loss' | 'best_score'
  restriction: 'none' | 'no_zoom' | 'no_move' | 'no_move_no_zoom'
  maxPlayers: number
  rounds: number
  timePerRound: number
  modifiers: ModifierKey[]
  guessStress?: boolean
  guessStressPercent?: number
}

export interface RoomState {
  code: string
  players: Player[]
  status: 'lobby' | 'playing' | 'results'
  currentRound: number
  totalRounds: number
  hostUsername: string
  settings: RoomSettings
  countdownEndsAt?: number
}

export interface PlayerRoundResult {
  username: string
  displayName: string
  avatarUrl?: string | null
  frameEffect?: string | null
  title?: string | null
  /** Equipped guess pin (components/guessPins.tsx), drawn around this guess. */
  pinEffect?: string | null
  score: number
  distance: number | null
  wrongFloor: boolean
  totalScore: number
  hp: number
  eliminated: boolean
  guessX?: number
  guessY?: number
  guessFloor?: number
}

/**
 * The podium row IS the server's final result. This used to be a hand-copied
 * interface that omitted `xpFromBoost` / `coinsFromBoost`, so the server
 * computed the boost split, put it on the wire, and the podium threw it away.
 * Aliasing the shared contract is what stops that drifting again.
 */
export type PodiumEntry = PlayerFinalResult

/** What `bot_match:settled` reports back after a match against a roster bot. */
export interface BotSettlement {
  result: 'win' | 'loss' | 'draw' | 'forfeit'
  eloBefore: number
  eloAfter: number
  eloDelta: number
  coinsEarned: number
  xpEarned: number
  /** False once the daily paid-match cap is hit — the rating still moved. */
  paid: boolean
}

export interface ChatMsg {
  username: string
  text: string
  timestamp: number
  isSystem?: boolean
}

export type Phase = 'browser' | 'quick-match' | 'lobby' | 'playing' | 'round-results' | 'finished'

export interface RoomInfo {
  code: string
  name: string
  hostUsername?: string
  maxPlayers: number
  currentPlayers: number
  isPrivate: boolean
  status: 'waiting' | 'playing' | 'finished'
  gamemode: string
  players: { username: string; avatarUrl?: string | null }[]
}
