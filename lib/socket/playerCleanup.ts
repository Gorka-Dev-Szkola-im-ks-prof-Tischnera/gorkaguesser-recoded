import { prisma } from '@/lib/prisma'
import { io } from './io'
import { rooms, roomIsAbandoned, destroyRoom, humanSeatCount, occupiedSeatCount, connectedHumanCount } from './roomState'
import { getRoomState } from './roomView'
import { resolveRound } from './roundLifecycle'
import { settleBotMatch } from './matchFinish'
import { quickSeatGone, settleQuickForfeit } from './quickRating'
import { evaluateLobbyStart } from './lobbyStart'
import { canStillGuess } from './powerUps'
import type { PlayerState, RoomData } from './types'

// ── Player Cleanup ─────────────────────────────────────────────────────────────

/** How long a dropped player keeps their seat before it is given up. */
export const SEAT_GRACE_MS = 45_000

/**
 * The longer hold for a player alone in a lobby. The usual reason a lone host
 * drops is that they switched apps to paste the invite link somewhere, and
 * 45 s is not enough to do that on a phone.
 */
export const LOBBY_GRACE_MS = 3 * 60_000

export const seatGraceTimers = new Map<string, ReturnType<typeof setTimeout>>()

function clearGraceTimer(socketId: string): void {
  const t = seatGraceTimers.get(socketId)
  if (t) { clearTimeout(t); seatGraceTimers.delete(socketId) }
}

/**
 * Hold a seat open after an involuntary disconnect.
 *
 * The player keeps their score, HP and any guess already in for this round, and
 * can reclaim the seat with `rejoin_room` (or by joining the same room again)
 * until the grace expires.
 *
 * The room stays up while any human seat is connected or held. When the last
 * held seat expires, cleanupPlayer removes it and the room goes with it.
 */
export function holdSeat(socketId: string, code: string | null) {
  if (!code) return
  const room = rooms.get(code)
  if (!room) return
  const player = room.players.get(socketId)
  if (!player) return

  player.disconnectedAt = Date.now()

  if (roomIsAbandoned(room)) {
    for (const p of room.players.values()) clearGraceTimer(p.socketId)
    destroyRoom(code)
    return
  }

  // Hand the host role on straight away, so a lobby whose host is mid-refresh
  // is not frozen. `room.hostUserId` remembers who made the room; rejoin_room
  // gives the role back.
  if (room.hostSocketId === socketId) {
    // Never hand the host role to a bot: a bot cannot emit `set_ready` or
    // `change_settings`, so a bot host freezes the lobby permanently.
    const live = Array.from(room.players.values()).find(
      (p) => !p.bot && p.socketId !== socketId && p.disconnectedAt === null,
    )
    if (live) room.hostSocketId = live.socketId
  }

  const loneInLobby = room.status === 'lobby' && humanSeatCount(room) === 1
  const graceMs = loneInLobby ? LOBBY_GRACE_MS : SEAT_GRACE_MS

  clearGraceTimer(socketId)
  const timer = setTimeout(() => {
    seatGraceTimers.delete(socketId)
    const stillThere = rooms.get(code)?.players.get(socketId)
    if (stillThere && stillThere.disconnectedAt !== null) cleanupPlayer(socketId, code)
  }, graceMs)
  seatGraceTimers.set(socketId, timer)

  prisma.room.update({ where: { code }, data: { currentPlayers: occupiedSeatCount(room) } }).catch(() => {})
  io?.to(code).emit('room_updated', getRoomState(room))

  // A round waiting only on players who are no longer connected must not sit
  // there until the full timeout. But only when someone is still here to see
  // it: if every human dropped at once (a proxy blip, a deploy), resolving now
  // would cost everyone the round for a two-second outage. The round timer
  // still runs, and the seats come back within the grace.
  if (room.status === 'playing' && connectedHumanCount(room) > 0) {
    // Past the room's clock only a +15 s seat can still guess (powerUps.ts).
    const waiting = Array.from(room.players.values()).filter(
      (p) => !p.eliminated && !p.bot && p.disconnectedAt === null && !p.guess && canStillGuess(room, p),
    )
    const botsPending = Array.from(room.players.values()).some((p) => p.bot && !p.eliminated && !p.guess && canStillGuess(room, p))
    if (waiting.length === 0 && !botsPending) {
      if (room.guessTimeout) { clearTimeout(room.guessTimeout); room.guessTimeout = undefined }
      void resolveRound(room, code)
    }
  }
}

/**
 * Put a held (or recovered) seat back on a live socket: clears the grace,
 * re-keys the seat if the socket id changed, and returns the host role to
 * the account that made the room.
 */
export function reclaimSeat(room: RoomData, player: PlayerState, oldSocketId: string, newSocketId: string): void {
  clearGraceTimer(oldSocketId)
  if (oldSocketId !== newSocketId) {
    clearGraceTimer(newSocketId)
    // Re-key in place. A delete + set moved the seat to the end of the Map,
    // so a host who reloaded jumped to the last card in everyone's lobby.
    const seats = Array.from(room.players.entries())
    room.players.clear()
    player.socketId = newSocketId
    for (const [id, p] of seats) {
      if (id === oldSocketId) room.players.set(newSocketId, player)
      else if (id !== newSocketId) room.players.set(id, p)
    }
    if (room.hostSocketId === oldSocketId) room.hostSocketId = newSocketId
  }
  player.disconnectedAt = null
  if (room.hostUserId !== undefined && player.userId === room.hostUserId) {
    room.hostSocketId = newSocketId
  }
  // The other one may have given up while this seat was held.
  settleQuickForfeit(room)
}

export function cleanupPlayer(socketId: string, code: string | null) {
  if (!code) return
  const room = rooms.get(code)
  if (!room) return

  clearGraceTimer(socketId)

  const gone = room.players.get(socketId)
  if (!room.players.delete(socketId)) return
  quickSeatGone(room, gone?.userId)

  /* A bot match whose human has gone is finished, not merely quiet. Settle it as
     a forfeit, which counts as a loss (the chess.com rule), so "quit before
     losing" is not a free way to protect a rating. Then tear the room down;
     otherwise a bot-only room would sit in memory with its timers running. */
  if (room.botMatch && humanSeatCount(room) === 0) {
    void settleBotMatch(room, code, 'forfeit')
    destroyRoom(code)
    return
  }

  if (room.players.size === 0 || roomIsAbandoned(room)) {
    for (const p of room.players.values()) clearGraceTimer(p.socketId)
    destroyRoom(code)
    return
  }

  if (room.hostSocketId === socketId) {
    // Same rule as holdSeat: a bot host can never start or configure a game.
    // Prefer a connected player over one inside their grace.
    const humans = Array.from(room.players.values()).filter((p) => !p.bot)
    const nextHost = humans.find((p) => p.disconnectedAt === null) ?? humans[0]
    room.hostSocketId = nextHost?.socketId ?? room.players.keys().next().value ?? socketId
  }

  prisma.room.update({ where: { code }, data: { currentPlayers: occupiedSeatCount(room) } }).catch(() => {})
  io?.to(code).emit('room_updated', getRoomState(room))

  if (room.status === 'playing') {
    const active = Array.from(room.players.values()).filter((p) => !p.eliminated)
    // Last one standing, or the leaver was the last one the round waited on.
    const waiting = active.filter((p) => !p.bot && p.disconnectedAt === null && !p.guess && canStillGuess(room, p))
    const botsPending = active.some((p) => p.bot && !p.guess && canStillGuess(room, p))
    if (active.length <= 1 || (waiting.length === 0 && !botsPending && connectedHumanCount(room) > 0)) {
      if (room.guessTimeout) { clearTimeout(room.guessTimeout); room.guessTimeout = undefined }
      void resolveRound(room, code)
    }
    return
  }

  // Fewer than two seats left cancels a running countdown; a leaver who was
  // the only one not ready lets the rest start.
  if (room.status === 'lobby') evaluateLobbyStart(room, code)
}
