/**
 * The versus wire contract, shared by the Socket.IO server (`lib/socket.ts`)
 * and every client that talks to it.
 *
 * These types used to live inside `lib/socket.ts` while the versus page kept a
 * hand-maintained second copy. The two drifted: `restriction`, `guessStress`
 * and `guessStressPercent` were reaching the client through structural luck and
 * optional-chaining rather than through a declared contract. One definition,
 * imported by both ends, is what stops that happening again.
 *
 * NOTE: `PlayerState` stays private to `lib/socket.ts`. It carries the server's
 * secrets (the in-flight guess, the seat token, the disconnect clock) and
 * must never be handed to a client. `VersusPlayer` below is the public shape.
 */

import type { PassStep } from '@/lib/apiTypes'
import type { Building, PlanSpot } from '@/lib/constants'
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
/**
 * How long after a match its podium is still handed back by `sync_state`
 * (SyncStatePayload.finished), so a reload in the finish gap or on the podium
 * itself lands back on the podium instead of the bare lobby.
 */
export const FINISHED_REPLAY_MS = 90_000

/**
 * Lobby start rules, shared for the same reason as the gaps above: the
 * countdown bar on the client is drawn against the same duration.
 *
 * Two or more ready players start LOBBY_COUNTDOWN_MS; everyone ready cuts it
 * to PRE_ROUND_MS, just long enough for the 3, 2, 1 over the lobby before the
 * round clock starts. A quick-match room seats both players ready and starts
 * after QUICK_MATCH_START_MS, so nobody has to find a button to get going.
 */
export const LOBBY_COUNTDOWN_MS = 15_000
export const QUICK_MATCH_START_MS = 5_000
/**
 * The beat between "everyone is ready" and round one: GGCountdown stamps 3,
 * 2, 1 over the lobby, and the round screen shows START. The half second on
 * top lets the lobby card read "Start za 4 s" for a moment first, so the
 * stamps never start mid-number after network latency.
 */
export const PRE_ROUND_MS = 3_500

/** HP every seat starts an HP match with, unless the host picked another. */
export const DEFAULT_START_HP = 1000
export const MIN_START_HP = 250
export const MAX_START_HP = 5000

/**
 * The score a round has to reach before it stops costing HP: 250 in round
 * one, 12% more every round after. Tuned for MAX_ROUND_SCORE = 500, so a
 * perfect player only starts bleeding around round 8 while a player who
 * scores nothing is out by round 4 at the default 1000 HP.
 */
export function hpThreshold(round: number): number {
  return Math.round(250 * Math.pow(1.12, Math.max(0, round - 1)))
}

/**
 * Every versus mode, by wire key. The rules for each (players, settings, gem
 * bonus, copy) are in lib/versusModes.ts, which client and server share; the
 * scoring lives in lib/socket/modes/<mode>.ts. `Room.gamemode` stores the key
 * as free text, so a new mode needs no migration.
 */
export const GAMEMODES = [
  'standard',
  'health_loss',
  'best_score',
  'duel',
  'blitz',
  'class_teams',
  'coop',
  'sudden_death',
] as const
export type Gamemode = (typeof GAMEMODES)[number]

/** Modes that run to the last seat standing: `rounds` is a cap there, 0 = no cap. */
export const ROUNDS_ARE_CAP: readonly Gamemode[] = ['health_loss', 'best_score', 'duel', 'sudden_death']

/** Modes where players drop out. `rounds` is a cap there, 0 = no cap. */
export function isEliminationMode(gamemode: Gamemode): boolean {
  return ROUNDS_ARE_CAP.includes(gamemode)
}

export function isGamemode(raw: unknown): raw is Gamemode {
  return typeof raw === 'string' && (GAMEMODES as readonly string[]).includes(raw)
}

/** How hard the co-op Węglarz plays (`coop` only). */
export type CoopLevel = 'easy' | 'normal' | 'hard'
/** The two modes quick match pairs players in. */
export type QuickMatchMode = 'standard' | 'blitz'
export type Restriction = 'none' | 'no_zoom' | 'no_move' | 'no_move_no_zoom'
export type RoomStatus = 'lobby' | 'playing' | 'results'

export interface RoomSettings {
  gamemode: Gamemode
  restriction: Restriction
  maxPlayers: number
  /**
   * `standard`: how many rounds are played (1-20).
   * Elimination modes: a hard cap (1-20), or 0 for no cap. At the cap the
   * best survivor wins (most HP in `health_loss`, then score).
   */
  rounds: number
  /** Seconds per round, 10-300, or 0 for no limit. */
  timePerRound: number
  modifiers: ModifierKey[]
  guessStress: boolean
  guessStressPercent: number
  /** HP each seat starts with in `health_loss` and `duel`. */
  startHp: number
  /** How hard Węglarz plays in `coop`. Ignored by every other mode. */
  coopLevel?: CoopLevel
  /**
   * Power-ups are earned and used in this room (lib/versusPowerUps.ts).
   * Absent means off. On by default in a room made with "Stwórz pokój", off
   * in quick match (the host may switch it on) and always off in a rated bot
   * match.
   */
  powerUps?: boolean
}

/** Where a room came from. Quick and bot rooms never show in the room list. */
export type RoomKind = 'custom' | 'quick' | 'bot'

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
  /** The rest of the look (lib/cosmetics.ts): tag icon and style, nickname style, font. */
  titleIcon?: string | null
  titleEffect?: string | null
  nameEffect?: string | null
  fontName?: string | null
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
  /** The round this seat was knocked out in, or null while still in. */
  eliminatedAtRound?: number | null
  /**
   * `class_teams`: the school class this seat plays for ("2B"), or null
   * while it has not picked one. Absent in every other mode.
   */
  team?: string | null
  /** The class came from the account (GorkaAPI or the class clan) and cannot be changed in the lobby. */
  teamLocked?: boolean
  /**
   * Used a power-up in the round on screen. The only thing anyone else ever
   * learns about another seat's power-ups: not which one, not how many held.
   */
  usedPowerUp?: boolean
  /** During a round: this seat has put its pin down. Where it put it, nobody hears before the results. */
  guessed?: boolean
}

export interface RoomState {
  code: string
  hostUsername: string
  players: VersusPlayer[]
  status: RoomStatus
  currentRound: number
  /** The round cap, or null when an elimination mode runs without one. */
  totalRounds: number | null
  settings: RoomSettings
  countdownEndsAt?: number
  /** Full length of the running lobby countdown, for the progress bar. */
  countdownMs?: number
  isPrivate?: boolean
  kind?: RoomKind
  /**
   * Why the lobby cannot start yet in this mode ("Potrzeba dwóch klas"), or
   * null when nothing but readiness is missing. Polish, shown as is.
   */
  startBlocker?: string | null
}

export interface PlayerRoundResult {
  username: string
  displayName: string
  avatarUrl?: string | null
  frameEffect?: string | null
  title?: string | null
  /** Equipped guess pin (components/guessPins.tsx), drawn around this guess. */
  pinEffect?: string | null
  /** The rest of the look (lib/cosmetics.ts): tag icon and style, nickname style, font. */
  titleIcon?: string | null
  titleEffect?: string | null
  nameEffect?: string | null
  fontName?: string | null
  score: number
  distance: number | null
  wrongFloor: boolean
  totalScore: number
  hp: number
  eliminated: boolean
  guessX?: number
  guessY?: number
  guessFloor?: number
  guessBuilding?: Building
  eliminatedAtRound?: number | null
  /** Knocked out by this very round (the results screen calls it out). */
  eliminatedNow?: boolean
  /** HP this round cost (`health_loss`, `duel`). */
  hpLost?: number
  /** `blitz`: the score before the speed factor, and the factor (0.5 to 1). */
  baseScore?: number
  timeFactor?: number
  /** `class_teams` / `coop`: the side this seat plays for. */
  team?: string | null
  isBot?: boolean
  /** Used a power-up this round. Only the marker: never which one. */
  usedPowerUp?: boolean
}

/**
 * What a round did in the mode's own terms, for the results screen to
 * explain: HP lost, who went out and why, team and co-op scores.
 */
export interface RoundModeInfo {
  gamemode: Gamemode
  /** `health_loss`: the score this round had to reach. */
  hpThreshold?: number
  /** `duel`: the round's damage multiplier and who took the hit. */
  duel?: { multiplier: number; damage: number; diff: number; loser: string | null }
  /** `blitz`: the round length the speed factor is measured against. */
  blitz?: { roundSeconds: number }
  /** `best_score` / `sudden_death`: who went out this round. */
  eliminated?: string[]
  /** `sudden_death`: every seat missed the floor, so nobody went out. */
  allMissed?: boolean
  /** `class_teams`: every class, best total first. */
  teams?: TeamStanding[]
  /** `coop`: the team's average against Węglarz, this round and overall. */
  coop?: CoopStanding
}

export interface TeamStanding {
  team: string
  /** The class average this round (rounded). Absent in the final summary. */
  roundScore?: number
  /** Sum of the class's round averages so far. */
  total: number
  /** Seats playing for the class. */
  members: number
  rank: number
}

export interface CoopStanding {
  /** This round: the team's average and Węglarz's score. */
  teamScore?: number
  botScore?: number
  /** Running totals: the sum of the team's round averages, and Węglarz's points. */
  teamTotal: number
  botTotal: number
  botName: string
  botKey: string
  level: CoopLevel
  roundWinner?: 'team' | 'bot' | 'draw'
  /** Rounds the team has taken off Węglarz so far. */
  roundsWon: number
}

export interface RoundResultsPayload {
  results: PlayerRoundResult[]
  panorama: PlanSpot
  /** How long the server waits before the next round or the podium. */
  nextInMs?: number
  /** True when this was the last round and the podium comes next. */
  final?: boolean
  /** The HP threshold this round was scored against (`health_loss` only). */
  hpThreshold?: number
  /** The round in the mode's terms. */
  mode?: RoundModeInfo
  /**
   * The next round's image, to download sealed while the results are read
   * (features/game/panoramaPreload.ts). An opaque ticket: it names no
   * panorama. Absent on the last round, and when the next panorama is only
   * picked at round start.
   */
  preload?: { ticket: string; round: number }
}

export interface PlayerFinalResult {
  username: string
  displayName: string
  avatarUrl?: string | null
  frameEffect?: string | null
  /** The equipped title's text; a bot's premise for a bot seat (draw it only when !isBot). */
  title?: string | null
  /** The rest of the look (lib/cosmetics.ts): tag icon and style, nickname style, font. */
  titleIcon?: string | null
  titleEffect?: string | null
  nameEffect?: string | null
  fontName?: string | null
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
   * The crowd bonus actually applied to `xpEarned`: `1 + 0.1 * (humans - 1)`.
   *
   * It is on the wire because the client cannot derive it. The podium used to
   * recompute it from the length of the results array, but the server pays on
   * `connectedPlayerCount`, so a seat whose owner dropped mid-match inflated
   * the number shown without inflating the number paid.
   */
  crowdMultiplier: number
  /** HP left at the end (`health_loss`). */
  hp?: number
  /** The round this player was knocked out in; null for a survivor. */
  eliminatedAtRound?: number | null
  /**
   * Won the match in this mode's terms: rank 1, or a member of the winning
   * class, or of a team that beat Węglarz. Drives the WIN stamp.
   */
  won?: boolean
  /** `class_teams` / `coop`: the side this seat played for. */
  team?: string | null
  isBot?: boolean
  /**
   * What the match did to this player's battle pass. Only ever on your own
   * row: the server sends every player their own copy of the podium. Missing
   * when the payout did not make it in time (`sync_state` has it a moment
   * later) or failed.
   */
  pass?: PassStep
}

/**
 * The match in the mode's terms, sent with `game_finished`: the class
 * standings, or the team's total against Węglarz.
 */
export interface MatchSummary {
  gamemode: Gamemode
  /** Usernames that won (see PlayerFinalResult.won). Empty on a draw. */
  winners: string[]
  teams?: TeamStanding[]
  coop?: CoopStanding & { won: boolean }
}

export interface GameStartedPayload {
  /**
   * An opaque, signed reference, not an id and not a file path. Both of those
   * name a pin in Eksploruj, which publishes exact coordinates, so putting
   * either on the wire mid-round handed players the answer. See
   * lib/panoramaToken.ts.
   */
  panorama: { imageUrl: string }
  roundNumber: number
  /**
   * The round cap, or null when an elimination mode runs until one player is
   * left. The client renders "Runda N" without a total in that case; it used
   * to receive 0 here and print "Runda 3/0".
   */
  totalRounds: number | null
  gamemode: Gamemode
  restriction: Restriction
  timePerRound: number
  modifiers: ModifierKey[]
  roundEndsAt: number
  initialYaw: number
  /** The pause between rounds, so the client counts the same gap down. */
  gapMs: number
  /**
   * The key to this round's sealed preload (base64url AES-256), sent only
   * now that the round's clock is running. Absent when nothing was preloaded.
   */
  preloadKey?: string
  /**
   * The server's Date.now() when this was sent. `roundEndsAt` is on the
   * server's clock, so the client counts it down with the offset
   * (features/versus/serverClock.ts), not against its own possibly-wrong clock.
   */
  serverNow?: number
}

/**
 * Everything a client needs to redraw the room after a reload, a dock "Wróć"
 * or a reconnect. Returned by the `sync_state` ack.
 */
export interface SyncStatePayload {
  room: RoomState
  /** The live round, when `room.status` is 'playing'. */
  round: (GameStartedPayload & { hasGuessed: boolean }) | null
  /** The last round's results, when `room.status` is 'results'. */
  results: (RoundResultsPayload & { roundNumber: number; nextAt: number }) | null
  /**
   * The podium of the match that just ended, when no new match has started,
   * it ended under FINISHED_REPLAY_MS ago, and this seat played in it. The
   * room may still read 'results' for a moment after `game_finished` while
   * the awards settle, so a client checks this before `results`. `id` is the
   * `finishId` of `game_finished`.
   */
  finished?: FinishedReplay | null
  /** The server's Date.now(), for the client clock offset (see GameStartedPayload). */
  serverNow?: number
}

/** A finished match's podium, kept for `sync_state` (see FINISHED_REPLAY_MS). */
export interface FinishedReplay {
  id: string
  results: PlayerFinalResult[]
  summary: MatchSummary | null
}

export interface ChatMessage {
  username: string
  /** Shown instead of the username when set. */
  displayName?: string
  text: string
  timestamp: number
  /**
   * The sender's look, read off their seat (no database read per line):
   * avatar with frame, nickname style and font, tag. Absent on system lines.
   */
  avatarUrl?: string | null
  frameEffect?: string | null
  title?: string | null
  titleIcon?: string | null
  titleEffect?: string | null
  nameEffect?: string | null
  fontName?: string | null
  /**
   * Server-assigned, unique in the room: what reactions and reports point
   * at, and how the client merges a replayed history with live lines.
   * Absent on client-made system lines.
   */
  id?: string
  /** A chat sticker id (lib/chatStickers.ts); `text` then holds its label. */
  sticker?: string | null
  /** A quick-line key (lib/versusChat.ts); `text` holds its words. */
  quick?: string | null
  /** Reaction key to the usernames who left it (lib/versusChat.ts). */
  reactions?: ChatReactions
}

/** Reaction key ('fire', 'laugh'...) to the usernames who reacted with it. */
export type ChatReactions = Record<string, string[]>

/**
 * What `send_chat` accepts: a typed line as a plain string (the original
 * contract), or one of a sticker the sender owns or a quick-line key.
 */
export type ChatSendPayload = string | { text?: string; sticker?: string; quick?: string }

/** The `chat_report` ack. */
export type ChatReportResult = { ok: true; already?: boolean } | { ok: false; error: string }

export interface SettingsSuggestion {
  fromUsername: string
  settings: Partial<Pick<RoomSettings, 'gamemode' | 'rounds' | 'timePerRound' | 'modifiers' | 'startHp' | 'coopLevel'>>
}

/** The fields `change_settings` accepts. Send only the ones that changed. */
export type SettingsChange = Partial<RoomSettings>

export interface ServerToClientEvents {
  room_updated: (room: RoomState) => void
  game_started: (data: GameStartedPayload) => void
  round_timer_updated: (data: { endsAt: number; serverNow?: number }) => void
  round_results: (data: RoundResultsPayload) => void
  /**
   * `summary` explains the result in the mode's terms (teams, co-op).
   * `finishId` names this match's podium, the same id `sync_state` replays in
   * SyncStatePayload.finished, so a client that already closed it can tell.
   */
  game_finished: (results: PlayerFinalResult[], summary?: MatchSummary, finishId?: string) => void
  chat_message: (msg: ChatMessage) => void
  /**
   * A chat line was not delivered. `muted` carries the end of a moderator's
   * mute (User.mutedUntil), so the client can say until when.
   */
  chat_rejected: (data: { reason: 'muted' | 'rate_limited'; until?: number }) => void
  /**
   * The room's last CHAT_HISTORY_MAX lines with their reactions, sent on
   * join, rejoin and sync_state. Replaces whatever the client held for it.
   */
  chat_history: (data: { roomCode: string; messages: ChatMessage[] }) => void
  /** A message's reactions changed: the whole set for that one message. */
  chat_reactions: (data: { id: string; reactions: ChatReactions }) => void
  error: (msg: string) => void
  kicked: () => void
  you_were_muted: () => void
  player_muted: (username: string) => void
  player_eliminated: (username: string) => void
  lobby_countdown: (data: { endsAt: number; durationMs?: number }) => void
  lobby_countdown_cancelled: () => void
  /**
   * The process got SIGTERM (a deploy). Running matches may finish within
   * `graceMs`; new rooms, joins and queue entries are refused until the new
   * instance is up.
   */
  server_restarting: (data: { graceMs: number }) => void
  settings_suggestion: (data: SettingsSuggestion) => void
  /** Players waiting in this socket's quick-match queue (per mode). */
  'quickMatch:queueCount': (count: number) => void
  'quickMatch:found': (data: { roomCode: string }) => void

  /**
   * Issued once on join. The client stores it and replays it in `rejoin_room`
   * to reclaim its seat after a refresh or a network blip.
   *
   * It is a bearer token for a scoring seat, so it goes to that one socket and
   * is stripped from every room broadcast (see `getRoomState`).
   */
  seat_token: (data: { roomCode: string; seatToken: string }) => void
  /** A rejoin succeeded and the seat is live again. */
  seat_reclaimed: (data: { roomCode: string }) => void
  /**
   * This account's seat was taken over by another connection (a duplicated
   * tab, or a phone that reconnected before its old socket timed out). This
   * socket no longer holds a seat.
   */
  seat_moved: () => void
  /**
   * The lobby was about to start while this account plays a match in another
   * tab, so this seat was given up (one match per account). Polish reason.
   */
  seat_released: (reason: string) => void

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
    /** False once the daily paid-match cap is reached: the rating still moves. */
    paid: boolean
    /** The same as `pass` on your own row of `game_finished`; null while the season cannot be read. */
    pass: PassStep | null
  }) => void
  /**
   * Nobody turned up for quick match inside the timeout. The client offers a
   * bot instead of dumping the player into a solo game, which is what the old
   * (structurally broken) HTTP matchmaker did.
   */
  'quickMatch:noOpponent': (data: { suggestedBotKey: string; waitedMs: number }) => void

  /* ── Power-ups (lib/versusPowerUps.ts) ──────────────────────────────────
     Everything but `powerup:applied` goes to the owner's socket only. */

  /** This seat's power-ups, after every change and at every round start. */
  'powerup:state': (state: PowerUpSelfState) => void
  /** Earned one at the end of a round. Drives the "dostajesz power-up" stamp. */
  'powerup:granted': (data: PowerUpGrantedPayload) => void
  /**
   * Someone used a power-up: the room gets the marker (no key), the owner
   * gets its own copy with the key. `phase: 'blocked'` goes to the owner only,
   * when an armed Tarcza takes a hit.
   */
  'powerup:applied': (data: PowerUpAppliedPayload) => void
  /** The answer as Podpowiedź piętra or Zawężenie tell it, to the owner only. */
  'powerup:hint': (data: { round: number; hint: PowerUpHint }) => void
}

/* ── Power-ups ──────────────────────────────────────────────────────────────
   Versus only. The rules and the copy are in lib/versusPowerUps.ts, the
   server side in lib/socket/powerUps.ts. Earned in the match, held at most
   POWER_UP_MAX_HELD at a time, one used per round, gone when the match ends. */

export const POWER_UP_KEYS = ['extra_time', 'floor_hint', 'narrow', 'shield', 'clear_view'] as const
export type PowerUpKey = (typeof POWER_UP_KEYS)[number]

export function isPowerUpKey(raw: unknown): raw is PowerUpKey {
  return typeof raw === 'string' && (POWER_UP_KEYS as readonly string[]).includes(raw)
}

/** Most power-ups a seat holds at once. A grant past this is lost. */
export const POWER_UP_MAX_HELD = 2
/** What +15 s adds to this seat's own deadline. */
export const EXTRA_TIME_MS = 15_000

/** Why a power-up was earned, for the stamp's second line. */
export type PowerUpGrantReason = 'great_round' | 'streak' | 'comeback'

/** What Podpowiedź piętra and Zawężenie reveal, in plan pixels (2000 × 2000). */
export type PowerUpHint =
  | { kind: 'floor'; building: Building; floor: number }
  | { kind: 'circle'; building: Building; x: number; y: number; r: number }

/** One seat's power-ups, as its own socket sees them. Never broadcast. */
export interface PowerUpSelfState {
  roomCode: string
  /** The round these fields describe (0 in the lobby). */
  round: number
  /** The room has power-ups on and this account has not switched them off. */
  enabled: boolean
  /** Why `enabled` is false: the room has them off, or the account opted out. */
  off: 'room' | 'opted_out' | null
  /** Held power-ups, in slot order (Q, E). */
  held: PowerUpKey[]
  /** The power-ups this room's mode and settings allow. */
  allowed: PowerUpKey[]
  /** The one used this round, or null. */
  usedThisRound: PowerUpKey | null
  /** +15 s: this seat's own deadline (epoch ms), or null. */
  deadlineAt: number | null
  /** Tarcza is armed and waiting for the next HP hit. */
  shieldArmed: boolean
  /** This round's hint, if one was used. */
  hint: PowerUpHint | null
  /** Czysty obraz this round: the visual modifiers are off for this seat. */
  clearView: boolean
  /** Progress to the next one: rounds in a row at 300+, last places banked. */
  streak: number
  comeback: number
}

export interface PowerUpGrantedPayload {
  key: PowerUpKey
  reason: PowerUpGrantReason
  round: number
}

export interface PowerUpAppliedPayload {
  username: string
  round: number
  phase: 'used' | 'blocked'
  /** Only in the owner's own copy. */
  key?: PowerUpKey
  /** `blocked`: the HP the shield took instead of the seat. */
  blocked?: number
}

export type PowerUpUseResult =
  | { ok: true; state: PowerUpSelfState }
  | { ok: false; error: string; state?: PowerUpSelfState }

export interface ClientToServerEvents {
  /**
   * A socket that still holds a seat gives it up first. The ack carries null
   * and a message when the room could not be made, so the button never just
   * sits there.
   */
  create_room: (
    data: {
      username?: string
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
      startHp?: number
      coopLevel?: string
      /** Power-ups in this room. Absent means on (the "Stwórz pokój" default). */
      powerUps?: boolean
    },
    cb: (roomCode: string | null, error?: string) => void
  ) => void
  /** Idempotent: joining the room this socket already sits in acks true. */
  join_room: (data: { roomCode: string; username?: string }, cb: (ok: boolean, error?: string) => void) => void
  /** Reclaim a held seat after a refresh/drop. */
  rejoin_room: (
    data: { roomCode: string; seatToken: string },
    cb: (ok: boolean, error?: string) => void
  ) => void
  /** Redraw after a reload or reconnect: null when this socket holds no seat. */
  sync_state: (cb: (state: SyncStatePayload | null) => void) => void
  set_ready: (ready: boolean) => void
  submit_guess: (data: { guessedX: number; guessedY: number; guessedFloor: number; guessedBuilding: Building }) => void
  send_chat: (payload: ChatSendPayload) => void
  /** Toggle a reaction (lib/versusChat.ts key) on a line of this room. */
  chat_react: (data: { id: string; reaction: string }) => void
  /** Report a line to the moderation queue, with its text and the room. */
  chat_report: (data: { id: string }, cb: (result: ChatReportResult) => void) => void
  /** Pull the room's chat history (null when this socket holds no seat). */
  chat_sync: (cb: (messages: ChatMessage[] | null) => void) => void
  leave_room: () => void
  kick_player: (targetUsername: string) => void
  mute_player: (targetUsername: string) => void
  change_settings: (data: SettingsChange) => void
  /**
   * `class_teams` lobby: play for this class ("2B"). Refused for a seat whose
   * class comes from the account, and outside the lobby.
   */
  set_team: (team: string, cb: (ok: boolean, error?: string) => void) => void
  suggest_settings: (data: {
    gamemode?: string
    rounds?: number
    timePerRound?: number
    modifiers?: string[]
    startHp?: number
    coopLevel?: string
  }) => void
  /**
   * Start a 1v1 against a roster bot.
   *
   * `standard` or `duel` (the modes with `botMatch` in lib/versusModes.ts):
   * `best_score` eliminates the lower scorer every round, which at 1v1 ends
   * the match after round one.
   */
  'bot_match:start': (
    data: { username?: string; botKey: string; rounds?: number; timePerRound?: number; gamemode?: string },
    cb: (ok: boolean, roomCodeOrError?: string) => void
  ) => void
  /** `mode` picks the queue: Klasyk (default) or Blitz. */
  'quickMatch:join': (data?: { username?: string; mode?: string }) => void
  'quickMatch:cancel': () => void
  /**
   * Use a held power-up now. One per round, before the guess (Tarcza also
   * after it). The ack carries this seat's new state, or why not (Polish).
   */
  'powerup:use': (data: { key: string }, cb: (res: PowerUpUseResult) => void) => void
}
