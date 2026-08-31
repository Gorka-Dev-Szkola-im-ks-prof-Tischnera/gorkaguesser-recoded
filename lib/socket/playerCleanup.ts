import { prisma } from '@/lib/prisma'
import { io } from './io'
import { rooms, roomIsAbandoned, destroyRoom, humanSeatCount, occupiedSeatCount } from './roomState'
import { getRoomState } from './roomView'
import { resolveRound } from './roundLifecycle'
import { settleBotMatch } from './matchFinish'

// ── Player Cleanup ─────────────────────────────────────────────────────────────

/** How long a dropped player keeps their seat before it is given up. */
export const SEAT_GRACE_MS = 45_000

export const seatGraceTimers = new Map<string, ReturnType<typeof setTimeout>>()

/**
 * Hold a seat open after an involuntary disconnect.
 *
 * The player keeps their score, HP and any guess already in for this round, and
 * can reclaim the seat with `rejoin_room` until the grace expires. Without this
 * a refresh mid-match cost you the game — `join_room` rejects with 'Gra już
 * trwa' once the room leaves the lobby.
 *
 * The room is still torn down immediately if NOBODY is connected any more:
 * holding seats for an empty room would keep its self-rescheduling timers
 * alive.
 */
export function holdSeat(socketId: string, code: string | null) {
  if (!code) return
  const room = rooms.get(code)
  if (!room) return
  const player = room.players.get(socketId)
  if (!player) return

  player.disconnectedAt = Date.now()

  if (roomIsAbandoned(room)) {
    for (const p of room.players.values()) {
      const t = seatGraceTimers.get(p.socketId)
      if (t) { clearTimeout(t); seatGraceTimers.delete(p.socketId) }
    }
    destroyRoom(code)
    return
  }

  // Hand the host role on straight away — a room whose host is mid-refresh
  // should not have its lobby controls frozen.
  if (room.hostSocketId === socketId) {
    // Never hand the host role to a bot: a bot cannot emit `set_ready` or
    // `change_settings`, so a bot host freezes the lobby permanently.
    const live = Array.from(room.players.values()).find(
      (p) => !p.bot && p.socketId !== socketId && p.disconnectedAt === null,
    )
    if (live) room.hostSocketId = live.socketId
  }

  const timer = setTimeout(() => {
    seatGraceTimers.delete(socketId)
    const stillThere = rooms.get(code)?.players.get(socketId)
    if (stillThere && stillThere.disconnectedAt !== null) cleanupPlayer(socketId, code)
  }, SEAT_GRACE_MS)
  seatGraceTimers.set(socketId, timer)

  prisma.room.update({ where: { code }, data: { currentPlayers: occupiedSeatCount(room) } }).catch(() => {})
  io?.to(code).emit('room_updated', getRoomState(room))

  // A round waiting only on players who are no longer connected must not sit
  // there until the full timeout.
  if (room.status === 'playing') {
    const waiting = Array.from(room.players.values()).filter(
      (p) => !p.eliminated && p.disconnectedAt === null && !p.guess,
    )
    if (waiting.length === 0) {
      if (room.guessTimeout) { clearTimeout(room.guessTimeout); room.guessTimeout = undefined }
      resolveRound(room, code)
    }
  }
}

export function cleanupPlayer(socketId: string, code: string | null) {
  if (!code) return
  const room = rooms.get(code)
  if (!room) return

  const pending = seatGraceTimers.get(socketId)
  if (pending) { clearTimeout(pending); seatGraceTimers.delete(socketId) }

  room.players.delete(socketId)

  /* A bot match whose human has gone is finished, not merely quiet. Settle it as
     a forfeit — which counts as a loss, the chess.com rule — so "quit before
     losing" is not a free way to protect a rating. Then tear the room down;
     otherwise a bot-only room would sit in memory with its timers running. */
  if (room.botMatch && humanSeatCount(room) === 0) {
    void settleBotMatch(room, code, 'forfeit')
    destroyRoom(code)
    return
  }

  if (room.players.size === 0) {
    destroyRoom(code)
  } else {
    if (room.hostSocketId === socketId) {
      // Same rule as holdSeat: a bot host can never start or configure a game.
      const nextHost = Array.from(room.players.values()).find((p) => !p.bot)
      room.hostSocketId = nextHost?.socketId ?? room.players.keys().next().value ?? socketId
    }
    if (room.status === 'playing') {
      const active = Array.from(room.players.values()).filter((p) => !p.eliminated)
      if (active.length <= 1) {
        if (room.guessTimeout) { clearTimeout(room.guessTimeout); room.guessTimeout = undefined }
        resolveRound(room, code)
        return
      }
    }
    prisma.room.update({ where: { code }, data: { currentPlayers: occupiedSeatCount(room) } }).catch(() => {})
    io?.to(code).emit('room_updated', getRoomState(room))
  }
}
