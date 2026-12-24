import { prisma } from '@/lib/prisma'
import { FINISHED_REPLAY_MS, ROUND_GAP_MS, type RoomSettings, type SyncStatePayload } from '@/lib/versusTypes'
import { sanitizeCoopLevel, seatLimit } from '@/lib/versusModes'
import { io, type VersusSocket } from './io'
import {
  sanitizeUsername,
  sanitizeGamemode,
  sanitizeRestriction,
  sanitizeModifiers,
  sanitizeTimePerRound,
  sanitizeRounds,
  sanitizeMaxPlayers,
  sanitizeStartHp,
  sanitizeGuessStressPercent,
  sanitizeRoomName,
} from './sanitize'
import { getUserCosmetics } from './cosmetics'
import { getRoomState, roundCap } from './roomView'
import {
  rooms,
  quickMatchQueue,
  emitQuickMatchCounts,
  clearQuickMatchTimer,
  generateRoomCode,
  generateSeatToken,
  occupiedSeatCount,
  serverState,
  DRAINING_MESSAGE,
  accountInRunningMatch,
  ownRoom,
  IN_OTHER_MATCH_MESSAGE,
} from './roomState'
import { cleanupPlayer, holdSeat, reclaimSeat } from './playerCleanup'
import { pickRandomPanoramaIds, panoramaCountFor } from './panoramaPool'
import { evaluateLobbyStart } from './lobbyStart'
import { normalizeSettings } from './modes'
import { syncCoopSeat } from './modes/coop'
import { emitSelfState } from './powerUps'
import { emitChatHistory } from './chat'
import type { PlayerState, RoomData } from './types'

/**
 * Sockets with a create/join in flight. A WeakSet of the socket objects, not
 * a flag on `socket.data`: connection-state recovery copies `data` onto the
 * new socket, and a flag copied mid-request would never be cleared.
 */
export const busySockets = new WeakSet<VersusSocket>()

const ROOM_CODE_RE = /^[0-9A-Z]{4,8}$/

/** Take this socket out of the quick-match queue, if it is in it. */
export function leaveQuickMatchQueue(socket: VersusSocket): void {
  clearQuickMatchTimer(socket.id)
  socket.leave('quickMatchQueue')
  if (quickMatchQueue.delete(socket.id)) emitQuickMatchCounts()
}

/** Give up whatever seat this socket holds, immediately (no grace). */
export function releaseSeat(socket: VersusSocket): void {
  const code = socket.data.roomCode
  if (!code) return
  socket.data.roomCode = undefined
  socket.leave(code)
  cleanupPlayer(socket.id, code)
}

/**
 * A seat moved to another connection of the same account (a duplicated tab,
 * or a phone that switched networks before the old socket timed out). The old
 * socket stops receiving the room and is told why.
 */
function detachSocket(socketId: string, code: string): void {
  const old = io?.sockets.sockets.get(socketId)
  if (!old) return
  old.leave(code)
  if (old.data.roomCode === code) old.data.roomCode = undefined
  old.emit('seat_moved')
}

function findSeatByUser(room: RoomData, userId: number): [string, PlayerState] | undefined {
  return Array.from(room.players.entries()).find(([, p]) => !p.bot && p.userId === userId)
}

/** Registrar for room-membership socket events. */
export function registerRoomLifecycleHandlers(socket: VersusSocket): void {
  // ── Create Room ───────────────────────────────────────────────────────────

  socket.on('create_room', async (data, cb) => {
    const ack = typeof cb === 'function' ? cb : () => {}
    if (serverState.draining) return ack(null, DRAINING_MESSAGE)

    // Identity comes from the authenticated handshake (socket/auth.ts), never
    // from `data.username`: that field is whatever the client chose to send.
    const hostUserId = socket.data.userId
    const hostUsername = socket.data.username
    if (!hostUserId || !hostUsername) return ack(null, 'Zaloguj się, żeby grać')
    // One match per account: a lobby opened from a second tab mid-match
    // would start a second one.
    if (accountInRunningMatch(hostUserId, ownRoom(socket))) return ack(null, IN_OTHER_MATCH_MESSAGE)
    if (busySockets.has(socket)) return ack(null, 'Chwileczkę, poprzednia akcja jeszcze trwa')

    busySockets.add(socket)
    try {
      const raw = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
      const gamemode = sanitizeGamemode(raw.gamemode)
      // Then fitted to the mode (lib/socket/modes): a two-seat duel, the
      // fixed blitz clock, a co-op level only in co-op.
      const settings: RoomSettings = normalizeSettings({
        gamemode,
        restriction: sanitizeRestriction(raw.restriction),
        maxPlayers: sanitizeMaxPlayers(raw.maxPlayers, 4),
        rounds: sanitizeRounds(raw.rounds, gamemode),
        timePerRound: sanitizeTimePerRound(raw.timePerRound),
        modifiers: sanitizeModifiers(raw.modifiers),
        guessStress: raw.guessStress === true,
        guessStressPercent: sanitizeGuessStressPercent(raw.guessStressPercent),
        startHp: sanitizeStartHp(raw.startHp),
        coopLevel: sanitizeCoopLevel(raw.coopLevel),
        // On unless the host switched them off (lib/versusPowerUps.ts).
        powerUps: raw.powerUps !== false,
      })

      const [dbUser, selectedPanoramaIds, hostCosmetics] = await Promise.all([
        prisma.user.findUnique({ where: { id: hostUserId }, select: { isBanned: true } }),
        pickRandomPanoramaIds(panoramaCountFor(settings)),
        getUserCosmetics(hostUsername),
      ])
      if (!dbUser || dbUser.isBanned) return ack(null, 'Konto zablokowane lub nieznane')
      if (selectedPanoramaIds.length === 0) return ack(null, 'Brak dostępnych panoram')
      // The awaits above take a moment: the player may have gone, or a deploy
      // may have started draining in the meantime.
      if (!socket.connected) return
      if (serverState.draining) return ack(null, DRAINING_MESSAGE)

      // Making a new room is a deliberate exit from the old one. This used to
      // `return` without calling back at all while a reclaimed seat existed,
      // so the "Stwórz pokój" button simply did nothing.
      releaseSeat(socket)
      leaveQuickMatchQueue(socket)

      const code = generateRoomCode()
      const hostSeatToken = generateSeatToken()
      const isPrivate = raw.isPrivate === true

      const room: RoomData = {
        code,
        hostSocketId: socket.id,
        hostUserId,
        kind: 'custom',
        isPrivate,
        mutedUsernames: new Set(),
        players: new Map([[
          socket.id,
          {
            socketId: socket.id, username: hostUsername, userId: hostUserId, ...hostCosmetics,
            // A class on the account is the seat's class in `class_teams`.
            team: hostCosmetics.schoolClass,
            ready: false, score: 0, hp: settings.startHp, eliminated: false, eliminatedAtRound: null,
            seatToken: hostSeatToken, disconnectedAt: null,
          },
        ]]),
        status: 'lobby',
        currentRound: 0,
        panoramaIds: selectedPanoramaIds,
        settings,
        settingsVersion: 0,
        modeState: {},
      }
      // `coop`: Węglarz takes his seat with the room.
      syncCoopSeat(room)
      rooms.set(code, room)

      socket.data.roomCode = code
      socket.join(code)

      ack(code)
      socket.emit('seat_token', { roomCode: code, seatToken: hostSeatToken })
      io!.to(code).emit('room_updated', getRoomState(rooms.get(code)!))

      prisma.room.create({
        data: {
          code,
          name: sanitizeRoomName(raw.name, `Pokój ${sanitizeUsername(hostUsername)}`),
          hostId: 0,
          maxPlayers: seatLimit(settings),
          currentPlayers: room.players.size,
          isPrivate,
          status: 'waiting',
          gamemode: settings.gamemode,
          rounds: settings.rounds,
          timePerRound: settings.timePerRound,
        },
      }).then(() => {
        // Destroyed while the insert was in flight: do not leave a ghost row.
        if (!rooms.has(code)) prisma.room.deleteMany({ where: { code } }).catch(() => {})
      }).catch(() => {})
    } catch {
      ack(null, 'Nie udało się stworzyć pokoju, spróbuj jeszcze raz')
    } finally {
      busySockets.delete(socket)
    }
  })

  // ── Join Room ─────────────────────────────────────────────────────────────

  socket.on('join_room', async (data, cb) => {
    const ack = typeof cb === 'function' ? cb : () => {}
    const code = String((data as { roomCode?: unknown } | undefined)?.roomCode ?? '').trim().toUpperCase()
    if (!ROOM_CODE_RE.test(code)) return ack(false, 'Nieprawidłowy kod pokoju')

    // Authenticated identity only; see create_room.
    const joinUserId = socket.data.userId
    const joinUsername = socket.data.username
    if (!joinUserId || !joinUsername) return ack(false, 'Zaloguj się, żeby grać')

    // Idempotent. Refreshing /versus?join=CODE used to replay the join, and
    // the join began by cleaning up "the old seat": the very seat the
    // automatic rejoin had just restored. Then it refused with 'Gra już trwa'.
    const room = rooms.get(code)
    if (socket.data.roomCode === code && room?.players.has(socket.id)) {
      ack(true)
      socket.emit('room_updated', getRoomState(room))
      emitChatHistory(socket, room)
      return
    }
    if (!room) return ack(false, 'Pokój nie istnieje')

    // This account already has a seat here (a reload whose rejoin has not
    // landed yet, or another tab). Identity is the handshake's, so the seat
    // is theirs: move it onto this socket instead of refusing.
    const own = findSeatByUser(room, joinUserId)
    if (own) {
      const [oldSocketId, seat] = own
      if (socket.data.roomCode && socket.data.roomCode !== code) releaseSeat(socket)
      leaveQuickMatchQueue(socket)
      if (oldSocketId !== socket.id) detachSocket(oldSocketId, code)
      reclaimSeat(room, seat, oldSocketId, socket.id)
      socket.data.roomCode = code
      socket.join(code)
      ack(true)
      socket.emit('seat_token', { roomCode: code, seatToken: seat.seatToken })
      socket.emit('seat_reclaimed', { roomCode: code })
      io!.to(code).emit('room_updated', getRoomState(room))
      emitChatHistory(socket, room)
      return
    }

    if (serverState.draining) return ack(false, DRAINING_MESSAGE)
    if (room.status !== 'lobby') return ack(false, 'Gra już trwa')
    // seatLimit: in `coop` Węglarz's seat comes on top of `maxPlayers`.
    if (occupiedSeatCount(room) >= seatLimit(room.settings)) return ack(false, 'Pokój pełny')
    // One match per account (this room is a lobby, so any match is elsewhere).
    if (accountInRunningMatch(joinUserId, ownRoom(socket))) return ack(false, IN_OTHER_MATCH_MESSAGE)
    if (busySockets.has(socket)) return ack(false, 'Chwileczkę, poprzednia akcja jeszcze trwa')

    busySockets.add(socket)
    try {
      const [joinDbUser, joinCosmetics] = await Promise.all([
        prisma.user.findUnique({ where: { id: joinUserId }, select: { isBanned: true } }),
        getUserCosmetics(joinUsername),
      ])
      if (!joinDbUser || joinDbUser.isBanned) return ack(false, 'Konto zablokowane lub nieznane')
      if (!socket.connected) return

      // Everything checked before the awaits can have changed during them:
      // two players racing for the last seat both passed the capacity gate.
      if (rooms.get(code) !== room) return ack(false, 'Pokój nie istnieje')
      if (serverState.draining) return ack(false, DRAINING_MESSAGE)
      if (room.status !== 'lobby') return ack(false, 'Gra już trwa')
      if (occupiedSeatCount(room) >= seatLimit(room.settings)) return ack(false, 'Pokój pełny')
      if (accountInRunningMatch(joinUserId, ownRoom(socket))) return ack(false, IN_OTHER_MATCH_MESSAGE)
      // One seat per account per room. Every seat is paid separately at the
      // end, so a second seat would double the payout.
      if (findSeatByUser(room, joinUserId)) return ack(false, 'Już jesteś w tym pokoju')

      // Joining a room is leaving the previous one.
      if (socket.data.roomCode && socket.data.roomCode !== code) releaseSeat(socket)
      leaveQuickMatchQueue(socket)

      const joinSeatToken = generateSeatToken()
      room.players.set(socket.id, {
        socketId: socket.id,
        username: joinUsername,
        userId: joinUserId,
        ...joinCosmetics,
        team: joinCosmetics.schoolClass,
        ready: false,
        score: 0,
        hp: room.settings.startHp,
        eliminated: false,
        eliminatedAtRound: null,
        seatToken: joinSeatToken,
        disconnectedAt: null,
      })

      // A host who is away (inside their grace) does not keep the room's
      // settings locked away from the players who are actually here.
      const host = room.players.get(room.hostSocketId)
      if (!host || host.bot || host.disconnectedAt !== null) room.hostSocketId = socket.id

      socket.data.roomCode = code
      socket.join(code)

      prisma.room.update({ where: { code }, data: { currentPlayers: occupiedSeatCount(room) } }).catch(() => {})

      ack(true)
      // To this socket only, never into the room broadcast.
      socket.emit('seat_token', { roomCode: code, seatToken: joinSeatToken })
      io!.to(code).emit('room_updated', getRoomState(room))
      emitChatHistory(socket, room)
      evaluateLobbyStart(room, code)
    } catch {
      ack(false, 'Nie udało się dołączyć, spróbuj jeszcze raz')
    } finally {
      busySockets.delete(socket)
    }
  })

  // ── Redraw after a reload ─────────────────────────────────────────────────

  /* The /versus page starts as a room browser. After a reload, or the dock's
     "Wróć", it asks here what it should be showing: the lobby, the live round
     (with whether this seat has guessed), or the last round's results. */
  socket.on('sync_state', (cb) => {
    if (typeof cb !== 'function') return
    const code = socket.data.roomCode
    const room = code ? rooms.get(code) : undefined
    const player = room?.players.get(socket.id)
    if (!room || !player) return cb(null)

    const round: SyncStatePayload['round'] = room.status === 'playing' && room.roundInfo
      ? {
          panorama: { imageUrl: room.roundInfo.imageUrl },
          roundNumber: room.currentRound,
          totalRounds: roundCap(room),
          gamemode: room.settings.gamemode,
          restriction: room.settings.restriction,
          timePerRound: room.settings.timePerRound,
          modifiers: room.settings.modifiers,
          roundEndsAt: room.roundEndsAt ?? 0,
          initialYaw: room.roundInfo.initialYaw,
          gapMs: ROUND_GAP_MS,
          hasGuessed: Boolean(player.guess) || player.eliminated,
        }
      : null
    const results: SyncStatePayload['results'] = room.status === 'results' && room.lastResults
      ? { ...room.lastResults }
      : null
    // Right after a match this seat played: its podium, so a reload in the
    // finish gap or on the podium does not lose it. Not 'playing' only: the
    // room still reads 'results' while the awards settle after the emit, and
    // the next match's first round clears lastFinished.
    const last = room.lastFinished
    const finished: SyncStatePayload['finished'] = room.status !== 'playing' && last
      && Date.now() - last.at < FINISHED_REPLAY_MS
      && last.results.some((r) => r.username === player.username)
      ? { id: last.id, results: last.results, summary: last.summary }
      : null

    // This seat's own power-ups (tray, hint, +15 s clock), to it alone.
    emitSelfState(room, player)
    // The last chat lines too: a reload empties the client's panel.
    emitChatHistory(socket, room)
    cb({ room: getRoomState(room), round, results, finished, serverNow: Date.now() })
  })

  // ── Kick Player ───────────────────────────────────────────────────────────

  socket.on('kick_player', (targetUsername) => {
    const code = socket.data.roomCode
    if (!code) return
    const room = rooms.get(code)
    if (!room || room.hostSocketId !== socket.id) return
    if (typeof targetUsername !== 'string') return
    // The host of a quick match is only whoever queued first. Mid-match a kick
    // would be a free win, and a rating loss for the other one. The button is
    // in the lobby only, so this stops nobody who plays through the game.
    if (room.kind === 'quick' && room.status !== 'lobby') return

    const targetEntry = Array.from(room.players.entries()).find(([, p]) => p.username === targetUsername)
    if (!targetEntry) return

    /* A bot cannot be kicked. It is in the roster like any other player, so
       the host's client can put its username on this event, and removing it
       mid-match would leave `settleBotMatch` scoring the human against an
       absent opponent, i.e. a free win and free rating. Leaving a bot match is
       what `leave_room` is for, and that settles as a forfeit. */
    if (targetEntry[1].bot) return

    const [targetSocketId] = targetEntry
    if (targetSocketId === socket.id) return
    const targetSocket = io!.sockets.sockets.get(targetSocketId)

    if (targetSocket) {
      targetSocket.emit('kicked')
      targetSocket.leave(code)
      targetSocket.data.roomCode = undefined
    }
    // cleanupPlayer, not a bare delete: it also clears a pending grace timer,
    // resolves a round that was only waiting on the kicked player, and
    // cancels a countdown that no longer has two players.
    cleanupPlayer(targetSocketId, code)
  })

  // ── Leave / Disconnect ────────────────────────────────────────────────────

  // Deliberate exit: the seat goes immediately, no grace.
  socket.on('leave_room', () => {
    releaseSeat(socket)
  })

  // An involuntary drop: refresh, tab switch, wifi blip. The seat is held so
  // the player can reclaim it with `rejoin_room` instead of losing a match.
  socket.on('disconnect', () => {
    // The pending "nobody came" timer holds a closure over this socket; left
    // armed it would fire into a dead connection every time.
    clearQuickMatchTimer(socket.id)
    if (quickMatchQueue.delete(socket.id)) emitQuickMatchCounts()
    holdSeat(socket.id, socket.data.roomCode ?? null)
  })

  // ── Reclaim a held seat ───────────────────────────────────────────────────

  socket.on('rejoin_room', (data, cb) => {
    const ack = typeof cb === 'function' ? cb : () => {}
    const roomCode = String((data as { roomCode?: unknown } | undefined)?.roomCode ?? '')
    const seatToken = (data as { seatToken?: unknown } | undefined)?.seatToken
    const room = rooms.get(roomCode)
    if (!room) return ack(false, 'Pokój już nie istnieje')
    if (typeof seatToken !== 'string' || seatToken.length === 0) return ack(false, 'Miejsce wygasło')

    const entry = Array.from(room.players.entries()).find(([, p]) => p.seatToken === seatToken)
    if (!entry) return ack(false, 'Miejsce wygasło')

    const [oldSocketId, player] = entry
    // A seat token only moves a seat between connections of the same account.
    if (player.userId !== undefined && player.userId !== socket.data.userId) return ack(false, 'Miejsce wygasło')
    // This socket already sits in another room: the client lost track of
    // which seat is current. Keep the live one.
    if (socket.data.roomCode && socket.data.roomCode !== room.code) return ack(false, 'Jesteś już w innym pokoju')

    // Re-key the seat onto this socket, preserving score, HP and any guess
    // already submitted this round. With connection-state recovery the id is
    // the same, and the seat still has to leave its grace.
    if (oldSocketId !== socket.id) detachSocket(oldSocketId, room.code)
    reclaimSeat(room, player, oldSocketId, socket.id)

    socket.data.roomCode = room.code
    socket.join(room.code)

    ack(true)
    socket.emit('seat_reclaimed', { roomCode: room.code })
    io!.to(room.code).emit('room_updated', getRoomState(room))
    emitChatHistory(socket, room)
    prisma.room.update({ where: { code: room.code }, data: { currentPlayers: occupiedSeatCount(room) } }).catch(() => {})
  })
}
