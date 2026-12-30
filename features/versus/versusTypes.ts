import type { PassStep } from '@/lib/apiTypes'
import type {
  ChatMessage,
  PlayerFinalResult,
  PlayerRoundResult as WirePlayerRoundResult,
  RoomSettings as WireRoomSettings,
  RoomState as WireRoomState,
  VersusPlayer,
} from '@/lib/versusTypes'

/**
 * A player in the room IS the server's broadcast shape.
 *
 * These were hand-copied interfaces, and they had already drifted: `Player`
 * was missing `disconnected`, `isBot` and `botKey`, so the page could not tell
 * a bot from a person and offered to kick one; `RoomState.totalRounds` stayed
 * a number after the server started sending null for "no cap". Aliasing the
 * shared contract is what stops that happening again.
 */
export type Player = VersusPlayer
export type RoomSettings = WireRoomSettings
export type RoomState = WireRoomState
export type PlayerRoundResult = WirePlayerRoundResult

/**
 * The podium row IS the server's final result. This used to be a hand-copied
 * interface that omitted `xpFromBoost` / `coinsFromBoost`, so the server
 * computed the boost split, put it on the wire, and the podium threw it away.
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
  /** False once the daily paid-match cap is hit; the rating still moved. */
  paid: boolean
  /** What the match did to the battle pass; null while the season cannot be read. */
  pass: PassStep | null
}

export interface ChatMsg extends ChatMessage {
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
