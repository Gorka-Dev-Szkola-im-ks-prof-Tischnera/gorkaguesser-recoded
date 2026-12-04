import { randomBytes } from 'crypto'
import { prisma } from '@/lib/prisma'
import { io } from './io'
import type { RoomData } from './types'

// ── Global State ───────────────────────────────────────────────────────────────

export const rooms = new Map<string, RoomData>()
export const quickMatchQueue = new Map<string, { socketId: string; username: string; userId: number }>()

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

// Hard cap on rounds for any single game. Elimination modes (health_loss /
// best_score) keep picking new panoramas each round, so without a ceiling a
// stuck game would grow room.panoramaIds — and re-arm its timer chain — forever.
export const MAX_ROUNDS = 50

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

/**
 * Is this room finished with, or just quiet?
 *
 * `connectedPlayerCount(room) === 0` is the right test for an ordinary room.
 * It is the wrong test for a bot match: the bot has no socket to hold the room
 * open, so the moment the human refreshes the count hits zero and the room —
 * and the match — is destroyed mid-game. A bot match therefore survives for as
 * long as its human's seat is still held.
 */
export function roomIsAbandoned(room: RoomData): boolean {
  if (connectedPlayerCount(room) > 0) return false
  if (room.botMatch && humanSeatCount(room) > 0) return false
  return true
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
