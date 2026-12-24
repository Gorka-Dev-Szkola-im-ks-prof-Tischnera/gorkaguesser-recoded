import { randomBytes } from 'crypto'
import { prisma } from '@/lib/prisma'
import type { QuickMatchMode } from '@/lib/versusTypes'
import { io } from './io'
import type { PlayerState, RoomData } from './types'

// ── Global State ───────────────────────────────────────────────────────────────

export const rooms = new Map<string, RoomData>()

/** One queued player. `mode` is the queue they wait in: Klasyk or Blitz. */
export interface QuickMatchEntry {
  socketId: string
  username: string
  userId: number
  mode: QuickMatchMode
  /**
   * The hidden quick match rating (lib/versusRating.ts); null while it is being
   * read, and nobody is paired before that. Server only, like everything here.
   */
  rating: number | null
  /** performance.now() when the wait began: no clock change can touch it. */
  queuedAt: number
  /**
   * A match is being set up for them. They stay in the queue meanwhile, so that
   * cancelling, dropping or going elsewhere works as for anybody in it, and a
   * pairing that falls through costs no waiting time.
   */
  pairing: boolean
}
export const quickMatchQueue = new Map<string, QuickMatchEntry>()

/**
 * Tell every queued socket how many are waiting in its own mode's queue.
 * Per socket rather than to the 'quickMatchQueue' room, because the room
 * spans both modes and a Blitz player waiting alone is not "2 in queue".
 */
export function emitQuickMatchCounts(): void {
  if (!io) return
  const counts = new Map<QuickMatchMode, number>()
  const waiting = Array.from(quickMatchQueue.values()).filter((e) => !e.pairing)
  for (const e of waiting) counts.set(e.mode, (counts.get(e.mode) ?? 0) + 1)
  for (const e of waiting) io.sockets.sockets.get(e.socketId)?.emit('quickMatch:queueCount', counts.get(e.mode) ?? 0)
}

/**
 * Per-socket "nobody came" timers for quick match.
 *
 * The socket queue had no timeout at all: a lone player sat in it indefinitely,
 * and the only ways out were the Cancel button and disconnecting. Meanwhile the
 * separate HTTP matchmaker behind /queue fell back to a *solo* game, which is
 * not what anyone queueing for 1v1 asked for. After this window the player is
 * offered a bot instead.
 */
export const quickMatchTimers = new Map<string, ReturnType<typeof setTimeout>>()
export const QUICK_MATCH_TIMEOUT_MS = 25_000

export function clearQuickMatchTimer(socketId: string): void {
  const t = quickMatchTimers.get(socketId)
  if (t) { clearTimeout(t); quickMatchTimers.delete(socketId) }
}

/**
 * Process-wide flags. `draining` is set by the SIGTERM handler (server.ts ->
 * lib/socket.ts drainSockets): running matches may finish, nothing new starts.
 */
export const serverState = { draining: false }

export const DRAINING_MESSAGE = 'Serwer zaraz się zrestartuje. Nowe gry ruszą za minutę.'

// Hard cap on rounds for any single game: defined with the modes, which read
// it in their game-over rule (lib/socket/modes/shared.ts).
export { MAX_ROUNDS } from './modes/shared'

// Count players in a room whose socket is still connected. A room with zero
// connected players is dead and must be torn down, even if a 'disconnect' event
// never fired — network drops, killed tabs and backgrounded mobile clients can
// silently orphan a room and leave its self-rescheduling timers running.
export function connectedPlayerCount(room: RoomData): number {
  if (!io) return room.players.size
  let n = 0
  for (const p of room.players.values()) {
    if (io.sockets.sockets.has(p.socketId)) n++
  }
  return n
}

/**
 * Seats that still count as occupied: a live socket, or one inside its
 * reconnect grace window. Used for the join capacity gate and the room's
 * `currentPlayers` — a player refreshing their tab must not lose their slot to
 * someone else, and must not make the room look emptier than it is.
 */
export function occupiedSeatCount(room: RoomData): number {
  if (!io) return room.players.size
  let n = 0
  for (const p of room.players.values()) {
    // A bot holds its seat permanently. Without this it counts as zero — its
    // socketId is synthetic and its `disconnectedAt` is null — and the join
    // capacity gate would happily let real players in over `maxPlayers`.
    if (p.bot || io.sockets.sockets.has(p.socketId) || p.disconnectedAt !== null) n++
  }
  return n
}

/** Seats held by a real person: connected, or inside the reconnect grace. */
export function humanSeatCount(room: RoomData): number {
  if (!io) return room.players.size
  let n = 0
  for (const p of room.players.values()) {
    if (p.bot) continue
    if (io.sockets.sockets.has(p.socketId) || p.disconnectedAt !== null) n++
  }
  return n
}

/** Human seats whose socket is live right now. Bots and seats in grace excluded. */
export function connectedHumanCount(room: RoomData): number {
  if (!io) return room.players.size
  let n = 0
  for (const p of room.players.values()) {
    if (!p.bot && io.sockets.sockets.has(p.socketId)) n++
  }
  return n
}

/** This account's seat in the room, under its socket id. A bot is nobody's account. */
export function findSeatByUser(room: RoomData, userId: number): [string, PlayerState] | undefined {
  return Array.from(room.players.entries()).find(([, p]) => !p.bot && p.userId === userId)
}

/**
 * The ACCOUNT holds a seat in a match that is being played (not a lobby), from
 * any tab or device (a seat held for a dropped tab counts too: it can come
 * back). Checking only the asking socket let tab B take a duel, an invite or
 * a new room while tab A was mid-match, and the account then sat in two
 * matches. A seat left with Opuść is gone, so it no longer counts.
 */
export function accountInRunningMatch(userId: number | undefined, except?: RoomData): boolean {
  if (!userId) return false
  for (const room of rooms.values()) {
    if (room === except || room.status === 'lobby') continue
    for (const p of room.players.values()) if (!p.bot && p.userId === userId) return true
  }
  return false
}

/**
 * The room this socket sits in, if any: passed as `except` above, so the tab
 * that plays the match keeps its own rules (joining elsewhere leaves it) and
 * only a second tab is stopped.
 */
export function ownRoom(socket: { data: { roomCode?: string } }): RoomData | undefined {
  const code = socket.data.roomCode
  return code ? rooms.get(code) : undefined
}

/** What a second tab is told when the account is already mid-match. */
export const IN_OTHER_MATCH_MESSAGE = 'Najpierw dokończ mecz w drugiej karcie.'

/**
 * Is this room finished with, or just quiet?
 *
 * A room is abandoned only when no human seat is connected AND none is inside
 * its reconnect grace. Checking connected sockets alone destroyed a room the
 * moment its last connected player dropped, so a host alone in the lobby who
 * refreshed (or put the phone away to share the link) lost the room, and a
 * proxy blip that dropped every socket at once killed every match. The grace
 * timers in playerCleanup.ts bound how long a quiet room can live: when the
 * last held seat expires it is removed, and the room goes with it.
 *
 * Bots never count: a bot-only room is finished.
 */
export function roomIsAbandoned(room: RoomData): boolean {
  return humanSeatCount(room) === 0
}

// Fully tear a room down: clear every pending timer and drop the map entry so
// the RoomData (players Map, mutedUsernames Set, panoramaIds array) is GC-able.
export function destroyRoom(code: string): void {
  const room = rooms.get(code)
  if (!room) return
  if (room.countdownTimer) clearTimeout(room.countdownTimer)
  if (room.guessTimeout) clearTimeout(room.guessTimeout)
  if (room.resolveTimer) clearTimeout(room.resolveTimer)
  // A bot's pending "think" timer is a fourth timer chain on the room; missing
  // it would fire a guess into a room that no longer exists.
  if (room.botMatch?.guessTimer) clearTimeout(room.botMatch.guessTimer)
  // Same for the co-op Węglarz.
  if (room.coopBot?.guessTimer) clearTimeout(room.coopBot.guessTimer)
  rooms.delete(code)
  prisma.room.deleteMany({ where: { code } }).catch(() => {})
}

// ── Utilities ──────────────────────────────────────────────────────────────────

/**
 * A seat token. Held by exactly one client, replayed on `rejoin_room` to
 * reclaim a scoring slot after a refresh or a dropped connection.
 *
 * `randomBytes`, not Math.random: this is a bearer credential for a seat that
 * `finishGame` pays real currency into.
 */
export function generateSeatToken(): string {
  return randomBytes(24).toString('hex')
}

export function generateRoomCode(): string {
  let code: string
  let attempts = 0
  do {
    code = randomBytes(3).toString('hex').toUpperCase()
    attempts++
  } while (rooms.has(code) && attempts < 10)
  return code!
}
