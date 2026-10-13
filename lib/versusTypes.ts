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

/**
 * How long the results screen is held before the server moves on, in ms.
 *
 * These belong in the wire contract rather than in `lib/socket/roundLifecycle.ts`
 * with the `setTimeout`s that use them, because the client counts the same gap
 * down on screen and importing the server module into a client bundle is not an
 * option. Keeping them here is what stops the two drifting: the countdown badge
 * used to be seeded with a flat 9 s against a 5 s server gap, so it read 00:04
 * at the exact moment the next round started.
 */
export const ROUND_GAP_MS = 5000
/** The longer hold before the podium, so the last scores can be read. */
export const FINISH_GAP_MS = 8000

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
  /** Equipped guess pin (components/guessPins.tsx), for the result map. */
  pinEffect?: string | null
  ready: boolean
  score: number
  hp: number
  eliminated: boolean
  /** True while the socket is gone but the seat is still held open. */
  disconnected?: boolean
  /** True for a roster bot. Bots have no socket and never hold a round open. */
  isBot?: boolean
  /** Roster key (lib/bots/roster.ts) when `isBot`. Drives the portrait. */
  botKey?: string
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
  /**
   * The crowd bonus actually applied to `xpEarned` — `1 + 0.1 * (humans - 1)`.
   *
   * It is on the wire because the client cannot derive it. The podium used to
   * recompute it from the length of the results array, but the server pays on
   * `connectedPlayerCount`, so a seat whose owner dropped mid-match inflated
   * the number shown without inflating the number paid.
   */
  crowdMultiplier: number
}

export interface GameStartedPayload {
  /**
   * An opaque, signed reference — not an id and not a file path. Both of those
   * name a pin in Eksploruj, which publishes exact coordinates, so putting
   * either on the wire mid-round handed players the answer. See
   * lib/panoramaToken.ts.
   */
  panorama: { imageUrl: string }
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

  /* ── Bots ───────────────────────────────────────────────────────────────── */

  /** In-character line from the bot, shown as a speech bubble. */
  bot_taunt: (data: { botKey: string; text: string; round: number }) => void
  /** A bot match has been created and the client should drop into its lobby. */
  'bot_match:started': (data: { roomCode: string; botKey: string; matchRef: string }) => void
  /** Settled: the rating moved, and this is by how much. */
  'bot_match:settled': (data: {
    matchRef: string
    botKey: string
    result: 'win' | 'loss' | 'draw' | 'forfeit'
    eloBefore: number
    eloAfter: number
    eloDelta: number
    coinsEarned: number
    xpEarned: number
    /** False once the daily paid-match cap is reached — rating still moves. */
    paid: boolean
  }) => void
  /**
   * Nobody turned up for quick match inside the timeout. The client offers a
   * bot instead of dumping the player into a solo game, which is what the old
   * (structurally broken) HTTP matchmaker did.
   */
  'quickMatch:noOpponent': (data: { suggestedBotKey: string; waitedMs: number }) => void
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
  /**
   * Start a 1v1 against a roster bot.
   *
   * `standard` gamemode only at v1: `best_score` eliminates the lower scorer
   * every round, which at 1v1 ends the match after round one.
   */
  'bot_match:start': (
    data: { username: string; botKey: string; rounds?: number; timePerRound?: number },
    cb: (ok: boolean, roomCodeOrError?: string) => void
  ) => void
  'quickMatch:join': (data: { username: string }) => void
  'quickMatch:cancel': () => void
}
