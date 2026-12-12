import { LOBBY_COUNTDOWN_MS, PRE_ROUND_MS } from '@/lib/versusTypes'
import { io } from './io'
import { rooms, occupiedSeatCount, serverState, accountInRunningMatch } from './roomState'
import { getRoomState } from './roomView'
import { startRound } from './roundLifecycle'
import { getMode } from './modes'
import { cleanupPlayer } from './playerCleanup'
import type { RoomData } from './types'

/*
 * When a lobby starts.
 *
 *   everyone ready (2+ seats)   PRE_ROUND_MS countdown (3, 2, 1), then start
 *   2+ ready, not everyone      LOBBY_COUNTDOWN_MS countdown, then start
 *   fewer than 2 ready/seated   no countdown (a running one is cancelled)
 *
 * It used to take the host pressing ready to start a 60 s countdown, a ready
 * non-host did nothing on their own, and the countdown kept running after
 * players left, so a one-player game could start and pay out.
 *
 * "Everyone ready" used to start the round on the spot, with no
 * lobby_countdown at all, so the 3-2-1 (LobbyCountdown's GGCountdown) only
 * ever played on the 15 s partial-ready countdown. The common private-room
 * case, both players pressing Gotowy, opened round one cold. It now runs the
 * short pre-round countdown instead, and a longer one already running is cut
 * down to it.
 *
 * A quick-match room is seated with both players ready and a short countdown
 * already running (matchmakingHandlers.ts). That countdown is kept even though
 * "everyone ready" holds, so the players get a beat to see who they drew.
 *
 * Each mode adds its own floor and rule (lib/socket/modes): "two" is the
 * mode's `minPlayers` where that is more (co-op needs two people plus
 * Węglarz), and while `startBlocker` names a reason (a seat without a class,
 * one class only, a third seat in a duel) nothing counts down.
 */

/** Seats whose account plays a running match in another room. True if any went. */
function releaseSeatsPlayingElsewhere(room: RoomData, code: string): boolean {
  const gone: string[] = []
  for (const [socketId, p] of room.players) {
    if (!p.bot && accountInRunningMatch(p.userId, room)) gone.push(socketId)
  }
  for (const socketId of gone) {
    const s = io?.sockets.sockets.get(socketId)
    if (s) {
      s.leave(code)
      if (s.data.roomCode === code) s.data.roomCode = undefined
      s.emit('seat_released', 'Grasz już mecz w innej karcie, więc miejsce w tym pokoju zostało zwolnione.')
    }
    cleanupPlayer(socketId, code)
  }
  return gone.length > 0
}

export function cancelLobbyCountdown(room: RoomData, code: string): boolean {
  if (!room.countdownTimer && room.countdownEndsAt === undefined) return false
  if (room.countdownTimer) clearTimeout(room.countdownTimer)
  room.countdownTimer = undefined
  room.countdownEndsAt = undefined
  room.countdownMs = undefined
  io?.to(code).emit('lobby_countdown_cancelled')
  return true
}

export function startLobbyCountdown(room: RoomData, code: string, ms: number): void {
  if (room.countdownTimer) clearTimeout(room.countdownTimer)
  const endsAt = Date.now() + ms
  room.countdownEndsAt = endsAt
  room.countdownMs = ms
  io?.to(code).emit('lobby_countdown', { endsAt, durationMs: ms })
  room.countdownTimer = setTimeout(() => {
    room.countdownTimer = undefined
    room.countdownEndsAt = undefined
    room.countdownMs = undefined
    if (rooms.get(code) !== room || room.status !== 'lobby') return
    // One match per account: a seat taken from a second tab whose account has
    // since started a match elsewhere is given up, and the lobby counts again.
    if (releaseSeatsPlayingElsewhere(room, code)) {
      // cleanupPlayer re-evaluates the lobby; only if that left no countdown
      // running is the old one called off here.
      if (rooms.get(code) === room && room.status === 'lobby' && !room.countdownTimer) {
        io?.to(code).emit('lobby_countdown_cancelled')
        evaluateLobbyStart(room, code)
      }
      return
    }
    if (serverState.draining || occupiedSeatCount(room) < 2 || getMode(room.settings.gamemode).startBlocker(room)) {
      io?.to(code).emit('lobby_countdown_cancelled')
      io?.to(code).emit('room_updated', getRoomState(room))
      return
    }
    void startRound(room, code)
  }, ms)
}

/**
 * Re-apply the start rules. Call after anything that changes who is seated or
 * ready: set_ready, join, leave, kick, a seat expiring, settings changes.
 */
export function evaluateLobbyStart(room: RoomData, code: string): void {
  if (rooms.get(code) !== room || room.status !== 'lobby') return

  if (serverState.draining) {
    cancelLobbyCountdown(room, code)
    return
  }

  const seats = Array.from(room.players.values())
  const occupied = occupiedSeatCount(room)
  const readyCount = seats.filter((p) => p.ready).length
  const mode = getMode(room.settings.gamemode)
  const minSeats = Math.max(2, mode.rules.minPlayers)

  if (occupied < minSeats || seats.length < minSeats || readyCount < minSeats || mode.startBlocker(room)) {
    cancelLobbyCountdown(room, code)
    return
  }

  if (seats.every((p) => p.ready)) {
    // The quick-match beat: keep its short countdown instead of cutting it.
    if (room.kind === 'quick' && room.countdownTimer) return
    // Already due within the pre-round beat (this one, or the tail of the
    // 15 s countdown): let it run rather than restart the 3, 2, 1.
    if (room.countdownTimer && room.countdownEndsAt !== undefined && room.countdownEndsAt - Date.now() <= PRE_ROUND_MS) return
    startLobbyCountdown(room, code, PRE_ROUND_MS)
    return
  }

  if (!room.countdownTimer) startLobbyCountdown(room, code, LOBBY_COUNTDOWN_MS)
}
