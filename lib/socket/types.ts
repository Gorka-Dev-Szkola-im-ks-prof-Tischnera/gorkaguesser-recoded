import type { VersusPreload } from '@/lib/versusPreload'
import type { BotDefinition } from '@/lib/bots/roster'
import type { FinishedReplay, PlayerRoundResult, PowerUpHint, PowerUpKey, RoomKind, RoomSettings, RoomStatus, RoundModeInfo } from '@/lib/versusTypes'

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
  /**
   * End of a moderator's chat mute (User.mutedUntil) in epoch ms, or null.
   * Read at the handshake and refreshed at most once a minute on send, so a
   * mute set mid-match still lands without a DB read per message.
   */
  mutedUntil?: number | null
  muteCheckedAt?: number
  /**
   * User.showOnline and User.invitePolicy at handshake time, the seed for the
   * presence store (lib/socket/presenceStore.ts). Later changes go straight
   * into the store; these are not re-read.
   */
  showOnline?: boolean
  invitePolicy?: string
  // The "request in flight" guard is `busySockets` in roomLifecycleHandlers,
  // not a field here: connection-state recovery copies `data` onto the
  // restored socket, and a copied flag would lock it out for good.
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
  /** The rest of the look (lib/cosmetics.ts): tag icon and style, nickname style, font. */
  titleIcon?: string | null
  titleEffect?: string | null
  nameEffect?: string | null
  fontName?: string | null
  ready: boolean
  guess?: { x: number; y: number; floor: number; submittedAt: number }
  score: number
  hp: number
  eliminated: boolean
  /** The round this seat was knocked out in. Ranks eliminations by survival. */
  eliminatedAtRound?: number | null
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
  /**
   * The class on the account (GorkaAPI's `class`, else the class clan), as
   * normalizeTeam() writes it, or null. Read once when the seat is made.
   */
  schoolClass?: string | null
  /** `class_teams`: the class this seat plays for, or null until picked. */
  team?: string | null
  /**
   * The account's own switch (User.powerUpsEnabled), read with the seat and
   * again at every match start. False: no tray, no earning. MUST be stripped
   * in `getRoomState`.
   */
  powerUpsEnabled?: boolean
  /**
   * This seat's power-ups in the running match (lib/socket/powerUps.ts).
   * Secret: held power-ups, hints, the armed shield. MUST be stripped in
   * `getRoomState`; only the "used one this round" marker goes out.
   */
  powerUps?: PowerUpSeat
  /**
   * This seat's own deadline in the live round (epoch ms) when +15 s is on,
   * else null: the room's `roundEndsAt` applies. A guess after it is refused,
   * and the round stays open until it passes. Cleared at every round start.
   */
  deadlineAt?: number | null
}

/** Server-side power-up state of one seat. Reset at every match start. */
export interface PowerUpSeat {
  /** Held power-ups, in slot order (Q, E). At most POWER_UP_MAX_HELD. */
  held: PowerUpKey[]
  /** The round a power-up was used in, and which one. One per round. */
  usedRound: number | null
  usedKey: PowerUpKey | null
  /** +15 s: what this round added to the seat's deadline (0 or EXTRA_TIME_MS). */
  extraMs: number
  /** Tarcza: armed until the next HP hit takes it. */
  shieldArmed: boolean
  /** The hint shown this seat, and the round it is for. */
  hint: { round: number; hint: PowerUpHint } | null
  /** The round Czysty obraz is on in, or null. */
  clearViewRound: number | null
  /** Rounds in a row at STREAK_SCORE or more. */
  streak: number
  /** Rounds banked in last place (the comeback charge). */
  comeback: number
}

/**
 * Per-match state a mode keeps between rounds (lib/socket/modes). Reset by
 * the mode's `beginMatch` at round one.
 */
export interface ModeState {
  /** `class_teams`: each class's running total of round averages. */
  teamTotals?: Map<string, number>
  /** `coop`: the team's and Węglarz's running totals. */
  coop?: { teamTotal: number; botTotal: number; roundsWon: number }
}

/**
 * The bot seat of a `coop` room. Its guesses are seeded from `matchRef` the
 * same way a bot match's are, and `guessTimer` is its pending think-timer.
 */
export interface CoopBotState {
  matchRef: string
  guessTimer?: ReturnType<typeof setTimeout>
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

/**
 * The rating side of a room that the quick match queue made. All the rules are
 * in lib/socket/quickRating.ts. Server only: `getRoomState` never sends it.
 */
export interface QuickRatedState {
  /** Idempotency key, minted with the room: a room has one rated match. */
  matchRef: string
  /** The two accounts the queue paired, lower id first. */
  pair: [number, number]
  /**
   * waiting   no round one yet
   * starting  round one is loading
   * running   round one was shown: from here on, whoever leaves loses
   * closed    rated, called off or not rateable. Final, so rematches stay out.
   */
  phase: 'waiting' | 'starting' | 'running' | 'closed'
  /** Who gave the match up, while the other one is still reconnecting. */
  goneUserId?: number
}

export interface RoomData {
  code: string
  hostSocketId: string
  /**
   * The account that made the room. A host who refreshes hands the role to a
   * live player for the duration (so the lobby is not frozen) and gets it back
   * on `rejoin_room`.
   */
  hostUserId?: number
  kind: RoomKind
  isPrivate: boolean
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
  countdownMs?: number
  roundEndsAt?: number
  /**
   * The panorama the live round is scored against. Pinned at `startRound` so a
   * later write to `panoramaIds` can never score a round against a different
   * place than the one on screen.
   */
  currentPanoramaId?: number
  /** What `sync_state` needs to put a reloading player back into the round. */
  roundInfo?: { imageUrl: string; initialYaw: number }
  /**
   * The last match's podium and when it was sent, replayed by `sync_state`
   * for FINISHED_REPLAY_MS while the room waits in its lobby. Cleared when
   * the next match starts.
   */
  lastFinished?: FinishedReplay & { at: number }
  /** The last `round_results`, replayed by `sync_state` between rounds. */
  lastResults?: {
    roundNumber: number
    results: PlayerRoundResult[]
    panorama: { floor: number; x: number; y: number }
    nextInMs: number
    nextAt: number
    final: boolean
    hpThreshold?: number
    mode?: RoundModeInfo
    preload?: { ticket: string; round: number }
  }
  /**
   * The next round's sealed preload (lib/versusPreload.ts): minted with the
   * results, its key released with that round's `game_started`.
   */
  nextPreload?: VersusPreload
  /** Bumped on every `change_settings`, so a slow repick can tell it is stale. */
  settingsVersion: number
  /** Present only for a match against a roster bot. */
  botMatch?: BotMatchState
  /** Present only in a room the quick match queue made. */
  quickRated?: QuickRatedState
  /** Present only in a `coop` room: Węglarz's guess seed and timer. */
  coopBot?: CoopBotState
  /**
   * When the live round's clock started (`startRound`). `blitz` measures each
   * guess's speed from here, on the server's clock, never the client's.
   */
  roundStartedAt?: number
  modeState: ModeState
}
