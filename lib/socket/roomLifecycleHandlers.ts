import { prisma } from '@/lib/prisma'
import { ROUNDS_PER_GAME } from '@/lib/constants'
import type { RoomSettings } from '@/lib/versusTypes'
import { io, type VersusSocket } from './io'
import { sanitizeUsername, sanitizeGamemode, sanitizeRestriction, sanitizeModifiers } from './sanitize'
import { getUserCosmetics } from './cosmetics'
import { getRoomState } from './roomView'
import {
  rooms,
  quickMatchQueue,
  clearQuickMatchTimer,
  generateRoomCode,
  generateSeatToken,
  occupiedSeatCount,
  connectedPlayerCount,
  destroyRoom,
} from './roomState'
import { cleanupPlayer, holdSeat, seatGraceTimers } from './playerCleanup'
import { pickRandomPanoramaIds } from './panoramaPool'

/** Registrar for room-membership socket events. */
export function registerRoomLifecycleHandlers(socket: VersusSocket): void {
  // ── Create Room ───────────────────────────────────────────────────────────

  socket.on('create_room', async (data, cb) => {
    if (socket.data.roomCode) return

    // Identity comes from the authenticated handshake (socket/auth.ts), never
    // from `data.username`: that field is whatever the client chose to send.
    const hostUserId: number | undefined = socket.data.userId
    const hostUsername: string | undefined = socket.data.username
    if (!hostUserId || !hostUsername) { socket.emit('error', 'Zaloguj się, żeby grać'); return }
    const dbUser = await prisma.user.findUnique({ where: { id: hostUserId }, select: { isBanned: true } })
    if (!dbUser || dbUser.isBanned) { socket.emit('error', 'Konto zablokowane lub nieznane'); return }

    const totalRounds = Math.min(Math.max(1, data.rounds ?? ROUNDS_PER_GAME), 20)
    const selectedPanoramaIds = await pickRandomPanoramaIds(totalRounds)
    const code = generateRoomCode()

    const rawData = data as typeof data & { guessStress?: unknown; guessStressPercent?: unknown }
    const settings: RoomSettings = {
      gamemode: sanitizeGamemode(data.gamemode),
      restriction: sanitizeRestriction((data as { restriction?: unknown }).restriction),
      maxPlayers: Math.min(Math.max(2, data.maxPlayers ?? 4), 16),
      rounds: totalRounds,
      timePerRound: Math.max(0, data.timePerRound ?? 60),
      modifiers: sanitizeModifiers(data.modifiers),
      guessStress: rawData.guessStress === true,
      guessStressPercent: typeof rawData.guessStressPercent === 'number' ? Math.min(75, Math.max(5, rawData.guessStressPercent)) : 25,
    }

    const hostCosmetics = await getUserCosmetics(hostUsername)
    const hostSeatToken = generateSeatToken()

    rooms.set(code, {
      code,
      hostSocketId: socket.id,
      mutedUsernames: new Set(),
      players: new Map([[
        socket.id,
        { socketId: socket.id, username: hostUsername, userId: hostUserId, ...hostCosmetics, ready: false, score: 0, hp: 2000, eliminated: false, seatToken: hostSeatToken, disconnectedAt: null },
      ]]),
      status: 'lobby',
      currentRound: 0,
      panoramaIds: selectedPanoramaIds,
      settings,
    })

    try {
      await prisma.room.create({
        data: {
          code,
          name: data.name ?? `Pokój ${sanitizeUsername(hostUsername)}`,
          hostId: 0,
          maxPlayers: settings.maxPlayers,
          currentPlayers: 1,
          isPrivate: data.isPrivate ?? false,
          status: 'waiting',
          gamemode: settings.gamemode,
          rounds: totalRounds,
          timePerRound: settings.timePerRound,
        },
      })
    } catch {}

    socket.data.roomCode = code
    socket.join(code)
    cb(code)
    socket.emit('seat_token', { roomCode: code, seatToken: hostSeatToken })
    io!.to(code).emit('room_updated', getRoomState(rooms.get(code)!))
  })

  // ── Join Room ─────────────────────────────────────────────────────────────

  socket.on('join_room', async (data, cb) => {
    // Leave any existing room first
    if (socket.data.roomCode) {
      cleanupPlayer(socket.id, socket.data.roomCode)
      socket.leave(socket.data.roomCode)
      socket.data.roomCode = undefined
    }

    const room = rooms.get(data.roomCode)
    if (!room) return cb(false, 'Pokój nie istnieje')
    if (room.status !== 'lobby') return cb(false, 'Gra już trwa')
    if (occupiedSeatCount(room) >= room.settings.maxPlayers) return cb(false, 'Pokój pełny')

    // Authenticated identity only; see create_room.
    const joinUserId: number | undefined = socket.data.userId
    const joinUsername: string | undefined = socket.data.username
    if (!joinUserId || !joinUsername) return cb(false, 'Zaloguj się, żeby grać')
    const joinDbUser = await prisma.user.findUnique({ where: { id: joinUserId }, select: { isBanned: true } })
    if (!joinDbUser || joinDbUser.isBanned) return cb(false, 'Konto zablokowane lub nieznane')
    // One seat per account per room. Every seat is paid separately at the end,
    // so a second tab (or a script) holding another seat would double the payout.
    if (Array.from(room.players.values()).some((p) => p.userId === joinUserId)) {
      return cb(false, 'Już jesteś w tym pokoju')
    }

    const joinCosmetics = await getUserCosmetics(joinUsername)
    const joinSeatToken = generateSeatToken()
    room.players.set(socket.id, {
      socketId: socket.id,
      username: joinUsername,
      userId: joinUserId,
      ...joinCosmetics,
      ready: false,
      score: 0,
      hp: 2000,
      eliminated: false,
      seatToken: joinSeatToken,
      disconnectedAt: null,
    })

    socket.data.roomCode = data.roomCode
    socket.join(data.roomCode)

    try {
      await prisma.room.update({ where: { code: data.roomCode }, data: { currentPlayers: connectedPlayerCount(room) } })
    } catch {}

    cb(true)
    // To this socket only — never into the room broadcast.
    socket.emit('seat_token', { roomCode: data.roomCode, seatToken: joinSeatToken })
    io!.to(data.roomCode).emit('room_updated', getRoomState(room))
  })

  // ── Kick Player ───────────────────────────────────────────────────────────

  socket.on('kick_player', (targetUsername) => {
    const code = socket.data.roomCode
    if (!code) return
    const room = rooms.get(code)
    if (!room || room.hostSocketId !== socket.id) return

    const targetEntry = Array.from(room.players.entries()).find(([, p]) => p.username === targetUsername)
    if (!targetEntry) return

    /* A bot cannot be kicked. It is in the roster like any other player, so
       the host's client can put its username on this event — and removing it
       mid-match would leave `settleBotMatch` scoring the human against an
       absent opponent, i.e. a free win and free rating. Leaving a bot match is
       what `leave_room` is for, and that settles as a forfeit. */
    if (targetEntry[1].bot) return

    const [targetSocketId] = targetEntry
    const targetSocket = io!.sockets.sockets.get(targetSocketId)

    if (targetSocket) {
      targetSocket.emit('kicked')
      targetSocket.leave(code)
      targetSocket.data.roomCode = undefined
    }
    room.players.delete(targetSocketId)

    if (room.players.size === 0) {
      // destroyRoom, not a hand-rolled delete: it also clears the room's
      // self-rescheduling timers, which the raw teardown here leaked.
      destroyRoom(code)
    } else {
      prisma.room.update({ where: { code }, data: { currentPlayers: occupiedSeatCount(room) } }).catch(() => {})
      io!.to(code).emit('room_updated', getRoomState(room))
    }
  })

  // ── Leave / Disconnect ────────────────────────────────────────────────────

  // Deliberate exit — the seat goes immediately, no grace.
  socket.on('leave_room', () => {
    const code = socket.data.roomCode
    cleanupPlayer(socket.id, code ?? null)
    socket.leave(code ?? '')
    socket.data.roomCode = undefined
  })

  // An involuntary drop — refresh, tab switch, wifi blip. The seat is held so
  // the player can reclaim it with `rejoin_room` instead of losing a match.
  socket.on('disconnect', () => {
    // The pending "nobody came" timer holds a closure over this socket; left
    // armed it would fire into a dead connection every time.
    clearQuickMatchTimer(socket.id)
    if (quickMatchQueue.delete(socket.id)) {
      io!.to('quickMatchQueue').emit('quickMatch:queueCount', quickMatchQueue.size)
    }
    holdSeat(socket.id, socket.data.roomCode ?? null)
  })

  // ── Reclaim a held seat ───────────────────────────────────────────────────

  socket.on('rejoin_room', async ({ roomCode, seatToken }, cb) => {
    const room = rooms.get(String(roomCode ?? ''))
    if (!room) return cb(false, 'Pokój już nie istnieje')

    const entry = Array.from(room.players.entries()).find(
      ([, p]) => p.seatToken === seatToken && typeof seatToken === 'string' && seatToken.length > 0,
    )
    if (!entry) return cb(false, 'Miejsce wygasło')

    const [oldSocketId, player] = entry
    // A seat token only moves a seat between connections of the same account.
    if (player.userId !== undefined && player.userId !== socket.data.userId) return cb(false, 'Miejsce wygasło')
    if (oldSocketId === socket.id) return cb(true)

    // Re-key the seat onto the new socket, preserving score, HP and any guess
    // already submitted this round.
    const graceTimer = seatGraceTimers.get(oldSocketId)
    if (graceTimer) { clearTimeout(graceTimer); seatGraceTimers.delete(oldSocketId) }

    room.players.delete(oldSocketId)
    player.socketId = socket.id
    player.disconnectedAt = null
    room.players.set(socket.id, player)
    if (room.hostSocketId === oldSocketId) room.hostSocketId = socket.id

    socket.data.roomCode = room.code
    socket.join(room.code)

    cb(true)
    socket.emit('seat_reclaimed', { roomCode: room.code })
    io!.to(room.code).emit('room_updated', getRoomState(room))
  })
}
