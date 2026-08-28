/**
 * The versus wire contract — shared by the Socket.IO server (`lib/socket.ts`)
 * and every client that talks to it.
 *
 * These types used to live inside `lib/socket.ts` while the versus page kept a
 * hand-maintained second copy. The two drifted: `restriction`, `guessStress`
 * and `guessStressPercent` were reaching the client through structural luck and
 * optional-chaining rather than through a declared contract. One definition,
 * imported by both ends, is what stops that happening again.
 *
 * NOTE: `PlayerState` stays private to `lib/socket.ts`. It carries the server's
 * secrets — the in-flight guess, the seat token, the disconnect clock — and
 * must never be handed to a client. `VersusPlayer` below is the public shape.
 */

import type { ModifierKey } from '@/lib/gameSettings'

export type Gamemode = 'standard' | 'health_loss' | 'best_score'
export type Restriction = 'none' | 'no_zoom' | 'no_move' | 'no_move_no_zoom'
export type RoomStatus = 'lobby' | 'playing' | 'results'

export interface RoomSettings {
  gamemode: Gamemode
  restriction: Restriction
  maxPlayers: number
  rounds: number
  timePerRound: number
  modifiers: ModifierKey[]
  guessStress: boolean
  guessStressPercent: number
}

/** A player as broadcast to the room. Never includes the guess or seat token. */
export interface VersusPlayer {
  socketId: string
  username: string
  displayName: string
  avatarUrl?: string | null
  frameEffect?: string | null
  title?: string | null
  ready: boolean
  score: number
  hp: number
  eliminated: boolean
  /** True while the socket is gone but the seat is still held open. */
  disconnected?: boolean
}

export interface RoomState {
  code: string
  hostUsername: string
  players: VersusPlayer[]
  status: RoomStatus
  currentRound: number
  totalRounds: number
  settings: RoomSettings
  countdownEndsAt?: number
}

export interface PlayerRoundResult {
  username: string
  displayName: string
  avatarUrl?: string | null
  frameEffect?: string | null
  title?: string | null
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

export interface PlayerFinalResult {
  username: string
  displayName: string
  avatarUrl?: string | null
  frameEffect?: string | null
  totalScore: number
  coinsEarned: number
  gemsEarned: number
  xpEarned: number
  rank: number
  /**
   * How much of `xpEarned` / `coinsEarned` came from the player's personal
   * boost item. Zero when no boost was live.
   *
   * These exist because the podium used to be emitted BEFORE the awards were
   * computed, so it showed the unboosted figure while the database credited the
   * boosted one. The emit now waits for the awards, and carries the split so
   * the summary can show "+N z boosta".
   */
  xpFromBoost: number
  coinsFromBoost: number
}

export interface GameStartedPayload {
  panorama: { id: number; panoramaPath: string }
  roundNumber: number
  totalRounds: number
  gamemode: Gamemode
  restriction: Restriction
  timePerRound: number
  modifiers: ModifierKey[]
  roundEndsAt: number
  initialYaw: number
}

export interface ChatMessage {
  username: string
  text: string
  timestamp: number
}

export interface SettingsSuggestion {
  fromUsername: string
  settings: Partial<Pick<RoomSettings, 'gamemode' | 'rounds' | 'timePerRound' | 'modifiers'>>
}

export interface ServerToClientEvents {
  room_updated: (room: RoomState) => void
  game_started: (data: GameStartedPayload) => void
  round_timer_updated: (data: { endsAt: number }) => void
  round_results: (data: {
    results: PlayerRoundResult[]
    panorama: { floor: number; x: number; y: number }
  }) => void
  game_finished: (results: PlayerFinalResult[]) => void
  chat_message: (msg: ChatMessage) => void
  error: (msg: string) => void
  kicked: () => void
  you_were_muted: () => void
  player_muted: (username: string) => void
  player_eliminated: (username: string) => void
  lobby_countdown: (data: { endsAt: number }) => void
  lobby_countdown_cancelled: () => void
  settings_suggestion: (data: SettingsSuggestion) => void
  'quickMatch:queueCount': (count: number) => void
  'quickMatch:found': (data: { roomCode: string }) => void

  /**
   * Issued once on join. The client stores it and replays it in `rejoin_room`
   * to reclaim its seat after a refresh or a network blip.
   *
   * It is a bearer token for a scoring seat, so it goes to that one socket and
   * is stripped from every room broadcast — see `getRoomState`.
   */
  seat_token: (data: { roomCode: string; seatToken: string }) => void
  /** A rejoin succeeded and the seat is live again. */
  seat_reclaimed: (data: { roomCode: string }) => void
}

export interface ClientToServerEvents {
  create_room: (
    data: {
      username: string
      name?: string
      maxPlayers?: number
      isPrivate?: boolean
      gamemode?: string
      restriction?: string
      rounds?: number
      timePerRound?: number
      modifiers?: string[]
      guessStress?: boolean
      guessStressPercent?: number
    },
    cb: (roomCode: string) => void
  ) => void
  join_room: (data: { roomCode: string; username: string }, cb: (ok: boolean, error?: string) => void) => void
  /** Reclaim a held seat after a refresh/drop. */
  rejoin_room: (
    data: { roomCode: string; seatToken: string },
    cb: (ok: boolean, error?: string) => void
  ) => void
  set_ready: (ready: boolean) => void
  submit_guess: (data: { guessedX: number; guessedY: number; guessedFloor: number }) => void
  send_chat: (text: string) => void
  leave_room: () => void
  kick_player: (targetUsername: string) => void
  mute_player: (targetUsername: string) => void
  change_settings: (data: Partial<Omit<RoomSettings, 'modifiers'>> & { modifiers?: ModifierKey[] }) => void
  suggest_settings: (data: {
    gamemode?: string
    rounds?: number
    timePerRound?: number
    modifiers?: string[]
  }) => void
  'quickMatch:join': (data: { username: string }) => void
  'quickMatch:cancel': () => void
}
