import { prisma } from '@/lib/prisma'
import type { RoomSettings } from '@/lib/versusTypes'
import { MODE_RULES, seatLimit } from '@/lib/versusModes'
import { io, type VersusSocket } from './io'
import {
  sanitizeGamemode,
  sanitizeGuessStressPercent,
  sanitizeMaxPlayers,
  sanitizeModifiers,
  sanitizeRestriction,
  sanitizeRoomName,
  sanitizeRounds,
  sanitizeStartHp,
  sanitizeTimePerRound,
  sanitizeUsername,
} from './sanitize'
import { getUserCosmetics } from './cosmetics'
import { getRoomState } from './roomView'
import { accountInRunningMatch, generateRoomCode, generateSeatToken, rooms, serverState, DRAINING_MESSAGE } from './roomState'
import { busySockets, leaveQuickMatchQueue, releaseSeat } from './roomLifecycleHandlers'
import { pickRandomPanoramaIds, panoramaCountFor } from './panoramaPool'
import { evaluateLobbyStart } from './lobbyStart'
import { normalizeSettings } from './modes'
import type { PlayerState, RoomData } from './types'

/**
 * A room the SERVER opens with two people already in it: an accepted duel
 * challenge (challenges.ts). It is the "Stwórz pokój" path with the defaults
 * an empty create_room payload gets (lib/socket/sanitize.ts), so the room is
 * an ordinary private custom room: power-ups on (the custom-room default),
 * host = the challenger, both seats unready, the lobby start rules as usual.
 *
 * Only ever called with two sockets the server picked itself: the one that
 * accepted, and a live socket of the account that sent the challenge. A
 * client can never name who gets seated.
 *
 * Each seated socket gets `seat_token` (the client stores its seat) and
 * `seat_reclaimed` (a /versus page that is already open redraws through
 * sync_state); the client then navigates to /versus?join=CODE, and
 * join_room, being idempotent for a socket that already sits in the room,
 * simply acks.
 */

/**
 * What "Stwórz pokój" sends for a mode left at its defaults (the form seeds
 * from MODE_RULES[mode].defaults), through the same sanitisers create_room
 * uses. For Pojedynek: 2 seats, no round cap, 60 s, 1000 HP.
 */
export function defaultRoomSettings(gamemode: RoomSettings['gamemode']): RoomSettings {
  const mode = sanitizeGamemode(gamemode)
  const d = MODE_RULES[mode].defaults
  return normalizeSettings({
    gamemode: mode,
    restriction: sanitizeRestriction(undefined),
    maxPlayers: sanitizeMaxPlayers(d.maxPlayers, 4),
    rounds: sanitizeRounds(d.rounds, mode),
    timePerRound: sanitizeTimePerRound(d.timePerRound),
    modifiers: sanitizeModifiers(undefined),
    guessStress: false,
    guessStressPercent: sanitizeGuessStressPercent(undefined),
    startHp: sanitizeStartHp(d.startHp),
    // On unless the host switches them off, as in create_room.
    powerUps: true,
  })
}

/** A socket in a match that is being played (not a lobby). */
export function inRunningMatch(socket: VersusSocket): boolean {
  const code = socket.data.roomCode
  const room = code ? rooms.get(code) : undefined
  return Boolean(room && room.players.has(socket.id) && room.status !== 'lobby')
}

// Lives in roomState.ts so the room handlers can use it without a cycle.
export { accountInRunningMatch } from './roomState'

export type SeatedRoomResult = { ok: true; code: string } | { ok: false; error: string }

export async function openSeatedRoom(opts: {
  host: VersusSocket
  guest: VersusSocket
  settings: RoomSettings
  name: string
}): Promise<SeatedRoomResult> {
  const { host, guest, settings } = opts
  const hostId = host.data.userId
  const hostName = host.data.username
  const guestId = guest.data.userId
  const guestName = guest.data.username
  if (!hostId || !hostName || !guestId || !guestName || hostId === guestId) return { ok: false, error: 'Nie udało się zacząć pojedynku.' }
  if (serverState.draining) return { ok: false, error: DRAINING_MESSAGE }
  if (busySockets.has(host) || busySockets.has(guest)) return { ok: false, error: 'Chwileczkę, poprzednia akcja jeszcze trwa.' }

  busySockets.add(host)
  busySockets.add(guest)
  try {
    const [panoramaIds, hostLook, guestLook] = await Promise.all([
      pickRandomPanoramaIds(panoramaCountFor(settings)),
      getUserCosmetics(hostName),
      getUserCosmetics(guestName),
    ])
    if (panoramaIds.length === 0) return { ok: false, error: 'Brak dostępnych panoram.' }
    // Everything can change during the awaits.
    if (!host.connected || !guest.connected) return { ok: false, error: 'Rywal właśnie się rozłączył.' }
    if (serverState.draining) return { ok: false, error: DRAINING_MESSAGE }
    if (inRunningMatch(host) || inRunningMatch(guest) || accountInRunningMatch(hostId) || accountInRunningMatch(guestId)) {
      return { ok: false, error: 'Jedno z was właśnie gra mecz.' }
    }

    // Taking the duel is leaving whatever lobby or queue either was in.
    for (const s of [host, guest]) {
      releaseSeat(s)
      leaveQuickMatchQueue(s)
    }

    const code = generateRoomCode()
    const seat = (s: VersusSocket, userId: number, username: string, look: Awaited<ReturnType<typeof getUserCosmetics>>): PlayerState => ({
      socketId: s.id,
      username,
      userId,
      ...look,
      team: look.schoolClass,
      ready: false,
      score: 0,
      hp: settings.startHp,
      eliminated: false,
      eliminatedAtRound: null,
      seatToken: generateSeatToken(),
      disconnectedAt: null,
    })
    const hostSeat = seat(host, hostId, hostName, hostLook)
    const guestSeat = seat(guest, guestId, guestName, guestLook)

    const room: RoomData = {
      code,
      hostSocketId: host.id,
      hostUserId: hostId,
      kind: 'custom',
      isPrivate: true,
      mutedUsernames: new Set(),
      players: new Map([[host.id, hostSeat], [guest.id, guestSeat]]),
      status: 'lobby',
      currentRound: 0,
      panoramaIds,
      settings,
      settingsVersion: 0,
      modeState: {},
    }
    rooms.set(code, room)

    for (const [s, p] of [[host, hostSeat], [guest, guestSeat]] as const) {
      s.data.roomCode = code
      s.join(code)
      s.emit('seat_token', { roomCode: code, seatToken: p.seatToken })
      s.emit('seat_reclaimed', { roomCode: code })
    }
    io?.to(code).emit('room_updated', getRoomState(room))
    evaluateLobbyStart(room, code)

    prisma.room.create({
      data: {
        code,
        name: sanitizeRoomName(opts.name, `Pokój ${sanitizeUsername(hostName)}`),
        hostId: 0,
        maxPlayers: seatLimit(settings),
        currentPlayers: room.players.size,
        isPrivate: true,
        status: 'waiting',
        gamemode: settings.gamemode,
        rounds: settings.rounds,
        timePerRound: settings.timePerRound,
      },
    }).then(() => {
      if (!rooms.has(code)) prisma.room.deleteMany({ where: { code } }).catch(() => {})
    }).catch(() => {})

    return { ok: true, code }
  } catch (e) {
    console.error('[openSeatedRoom] failed', e)
    return { ok: false, error: 'Nie udało się zacząć pojedynku.' }
  } finally {
    busySockets.delete(host)
    busySockets.delete(guest)
  }
}
