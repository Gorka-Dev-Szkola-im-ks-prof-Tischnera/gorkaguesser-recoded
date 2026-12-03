import type { BotDefinition } from '@/lib/bots/roster'
import type { RoomSettings, RoomStatus } from '@/lib/versusTypes'

/**
 * The wire contract now lives in `lib/versusTypes.ts` so the client imports the
 * same definitions instead of maintaining a second, drifting copy.
 *
 * `PlayerState` deliberately stays here: it carries the in-flight guess, the
 * seat token and the disconnect clock, none of which may ever reach a client.
 * `getRoomState` is the only place that converts it to the public shape.
 */
export interface SocketData {
  roomCode?: string
  chatTimestamps?: number[]
  /** Set by the handshake middleware (socket/auth.ts) from the session cookie. */
  userId?: number
  /** The account's username at handshake time. Never taken from the client. */
  username?: string
}

export interface PlayerState {
  socketId: string
  username: string
  /**
   * The authenticated account behind this seat (from the socket handshake).
   * Payouts go to this id, never to `username`. Absent only on bot seats.
   */
  userId?: number
  displayName: string
  avatarUrl?: string | null
  frameEffect?: string | null
  title?: string | null
  /** Equipped guess pin (components/guessPins.tsx), for the result map. */
  pinEffect?: string | null
  ready: boolean
  guess?: { x: number; y: number; floor: number; submittedAt: number }
  score: number
  hp: number
  eliminated: boolean
  /**
   * Bearer token for this seat. Lets a player reclaim their scoring slot after
   * a refresh or a dropped connection. MUST be stripped in `getRoomState` —
   * broadcasting it would hand every player everyone else's seat, and
   * `finishGame` pays out by username.
   */
  seatToken: string
  /** When the socket went away, or null while connected. */
  disconnectedAt: number | null
  /**
   * Set when this seat is a roster bot rather than a person.
   *
   * An explicit flag, never inferred from "has no live socket": a real player
   * inside their reconnect grace also has no live socket, and conflating the
   * two is what would break the capacity gate, the host handover and the
   * early-resolve set all at once.
   *
   * MUST be stripped in `getRoomState` — the wire carries `isBot`/`botKey`, not
   * the whole definition with its taunt pools.
   */
  bot?: BotDefinition
}

/** The bookkeeping a bot match needs beyond an ordinary room. */
export interface BotMatchState {
  /** Idempotency key, minted at creation. Settling is keyed on it. */
  matchRef: string
  botKey: string
  /** The human. Bot matches are strictly 1v1. */
  userId: number
  username: string
  /** Set once the result has been written, so a double finish cannot re-rate. */
  settled: boolean
  /** Pending think-timer, cleared on teardown. */
  guessTimer?: ReturnType<typeof setTimeout>
}

export interface RoomData {
  code: string
  hostSocketId: string
  mutedUsernames: Set<string>
  players: Map<string, PlayerState>
  status: RoomStatus
  currentRound: number
  panoramaIds: number[]
  settings: RoomSettings
  guessTimeout?: ReturnType<typeof setTimeout>
  countdownTimer?: ReturnType<typeof setTimeout>
  resolveTimer?: ReturnType<typeof setTimeout>
  countdownEndsAt?: number
  roundEndsAt?: number
  /** Present only for a match against a roster bot. */
  botMatch?: BotMatchState
}
