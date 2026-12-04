import { randomBytes } from 'crypto'
import { prisma } from '@/lib/prisma'
import { ROUNDS_PER_GAME } from '@/lib/constants'
import type { RoomSettings } from '@/lib/versusTypes'
import { getBot, closestBot } from '@/lib/bots/roster'
import { ggBotAvatar } from '@/lib/ggAssets'
import { io, type VersusSocket } from './io'
import { getUserCosmetics } from './cosmetics'
import { getRoomState } from './roomView'
import { pickRandomPanoramaIds } from './panoramaPool'
import {
  rooms,
  quickMatchQueue,
  quickMatchTimers,
  QUICK_MATCH_TIMEOUT_MS,
  clearQuickMatchTimer,
  generateRoomCode,
  generateSeatToken,
} from './roomState'
import { cleanupPlayer } from './playerCleanup'

/** Registrar for matchmaking socket events. */
export function registerMatchmakingHandlers(socket: VersusSocket): void {
  // ── Quick Match ───────────────────────────────────────────────────────────

  socket.on('quickMatch:join', async () => {
    // Authenticated identity only (socket/auth.ts); the payload's username is ignored.
    const userId: number | undefined = socket.data.userId
    const sanitized: string | undefined = socket.data.username
    if (!userId || !sanitized) { socket.emit('error', 'Zaloguj się, żeby grać'); return }
    // One queue entry per account, so two tabs cannot be matched against each
    // other and paid twice for one game.
    for (const [id, entry] of quickMatchQueue) {
      if (id !== socket.id && entry.userId === userId) { socket.emit('error', 'Już szukasz gry w innej karcie'); return }
    }
    quickMatchQueue.set(socket.id, { socketId: socket.id, username: sanitized, userId })
    socket.join('quickMatchQueue')
    io!.to('quickMatchQueue').emit('quickMatch:queueCount', quickMatchQueue.size)

    // Offer a bot if nobody turns up, instead of waiting forever.
    clearQuickMatchTimer(socket.id)
    quickMatchTimers.set(
      socket.id,
      setTimeout(async () => {
        quickMatchTimers.delete(socket.id)
        if (!quickMatchQueue.has(socket.id)) return

        // Suggest an opponent near the player's own rating, so the offer is a
        // real match rather than a random difficulty.
        let elo = 1000
        try {
          const u = await prisma.user.findUnique({
            where: { username: sanitized },
            select: { botElo: true },
          })
          if (u) elo = u.botElo
        } catch { /* the rating is a nicety; the offer still stands without it */ }

        socket.emit('quickMatch:noOpponent', {
          suggestedBotKey: closestBot(elo).key,
          waitedMs: QUICK_MATCH_TIMEOUT_MS,
        })
      }, QUICK_MATCH_TIMEOUT_MS),
    )

    if (quickMatchQueue.size >= 2) {
      const entries = Array.from(quickMatchQueue.entries())
      const [[id1, p1], [id2, p2]] = entries.slice(0, 2) as [[string, { socketId: string; username: string; userId: number }], [string, { socketId: string; username: string; userId: number }]]
      quickMatchQueue.delete(id1)
      quickMatchQueue.delete(id2)
      clearQuickMatchTimer(id1)
      clearQuickMatchTimer(id2)
      const s1 = io!.sockets.sockets.get(id1)
      const s2 = io!.sockets.sockets.get(id2)
      s1?.leave('quickMatchQueue')
      s2?.leave('quickMatchQueue')
      io!.to('quickMatchQueue').emit('quickMatch:queueCount', quickMatchQueue.size)

      const code = generateRoomCode()
      const selected = await pickRandomPanoramaIds(5)
      const settings: RoomSettings = { gamemode: 'standard', restriction: 'none', maxPlayers: 2, rounds: 5, timePerRound: 60, modifiers: [], guessStress: false, guessStressPercent: 25 }

      const [c1, c2] = await Promise.all([getUserCosmetics(p1.username), getUserCosmetics(p2.username)])
      const seat1 = generateSeatToken()
      const seat2 = generateSeatToken()

      rooms.set(code, {
        code,
        hostSocketId: id1,
        mutedUsernames: new Set(),
        players: new Map([
          [id1, { socketId: id1, username: p1.username, userId: p1.userId, ...c1, ready: false, score: 0, hp: 2000, eliminated: false, seatToken: seat1, disconnectedAt: null }],
          [id2, { socketId: id2, username: p2.username, userId: p2.userId, ...c2, ready: false, score: 0, hp: 2000, eliminated: false, seatToken: seat2, disconnectedAt: null }],
        ]),
        status: 'lobby',
        currentRound: 0,
        panoramaIds: selected,
        settings,
      })

      if (s1) { s1.data.roomCode = code; s1.join(code) }
      if (s2) { s2.data.roomCode = code; s2.join(code) }

      try {
        await prisma.room.create({
          data: {
            code,
            name: 'Szybka Gra 1v1',
            hostId: 0,
            maxPlayers: 2,
            currentPlayers: 2,
            isPrivate: true,
            status: 'waiting',
            gamemode: 'standard',
            rounds: 5,
            timePerRound: 60,
          },
        })
      } catch {}

      s1?.emit('seat_token', { roomCode: code, seatToken: seat1 })
      s2?.emit('seat_token', { roomCode: code, seatToken: seat2 })
      s1?.emit('quickMatch:found', { roomCode: code })
      s2?.emit('quickMatch:found', { roomCode: code })
      io!.to(code).emit('room_updated', getRoomState(rooms.get(code)!))
    }
  })

  socket.on('quickMatch:cancel', () => {
    quickMatchQueue.delete(socket.id)
    clearQuickMatchTimer(socket.id)
    socket.leave('quickMatchQueue')
    io!.to('quickMatchQueue').emit('quickMatch:queueCount', quickMatchQueue.size)
  })

  // -- Bot match -------------------------------------------------------------

  socket.on('bot_match:start', async ({ botKey, rounds, timePerRound }, cb) => {
    const bot = getBot(botKey)
    if (!bot) { cb(false, 'Nie ma takiego przeciwnika'); return }

    // Authenticated identity only (socket/auth.ts). The payload's username used
    // to decide whose rating this match writes to.
    const authedId: number | undefined = socket.data.userId
    const sanitized: string | undefined = socket.data.username
    if (!authedId || !sanitized) { cb(false, 'Zaloguj się, żeby grać'); return }
    const user = await prisma.user.findUnique({
      where: { id: authedId },
      select: { id: true, isBanned: true },
    })
    if (!user || user.isBanned) { cb(false, 'Konto zablokowane lub nieznane'); return }

    // Leave whatever room this socket was in, so it cannot hold two seats.
    quickMatchQueue.delete(socket.id)
    clearQuickMatchTimer(socket.id)
    socket.leave('quickMatchQueue')
    if (socket.data.roomCode) {
      cleanupPlayer(socket.id, socket.data.roomCode)
      socket.leave(socket.data.roomCode)
    }

    const roundCount = Math.min(10, Math.max(1, Math.trunc(rounds ?? ROUNDS_PER_GAME)))
    const perRound = Math.min(300, Math.max(0, Math.trunc(timePerRound ?? 60)))

    const panoramaIds = await pickRandomPanoramaIds(roundCount)
    if (panoramaIds.length === 0) { cb(false, 'Brak dostepnych panoram'); return }

    const code = generateRoomCode()
    const matchRef = randomBytes(16).toString('hex')
    const cosmetics = await getUserCosmetics(sanitized)
    const seatToken = generateSeatToken()

    /* The bot's map key is namespaced so it can never collide with a socket id
       (socket.io ids are ~20-char base64url), and its username is prefixed
       with '#' -- not a legal username -- so that even if a payout path were
       ever reached by accident, the `findUnique({ where: { username } })`
       behind it resolves to nothing and the bot earns nothing. */
    const botSeatId = `bot:${bot.key}:${code}`
    const botUsername = `#bot:${bot.key}`

    const settings: RoomSettings = {
      // `standard` only at v1: best_score eliminates the lower scorer every
      // round, so at 1v1 the match would end after round one.
      gamemode: 'standard',
      restriction: 'none',
      maxPlayers: 2,
      rounds: roundCount,
      timePerRound: perRound,
      modifiers: [],
      guessStress: false,
      guessStressPercent: 25,
    }

    rooms.set(code, {
      code,
      hostSocketId: socket.id,
      mutedUsernames: new Set(),
      players: new Map([
        [socket.id, { socketId: socket.id, username: sanitized, userId: user.id, ...cosmetics, ready: false, score: 0, hp: 2000, eliminated: false, seatToken, disconnectedAt: null }],
        // `ready: true` is load-bearing: a bot has no socket to emit
        // `set_ready`, so without it the all-ready start path can never fire
        // and the lobby waits for a readiness that will never arrive.
        /* `avatarUrl` is the bot's real portrait, not null. With null,
           UserAvatar falls back to the first letter of the username — and the
           username is namespaced `#bot:weglarz`, so every bot rendered as a
           grey "#" in the roster, the live ranking and on the podium. */
        [botSeatId, { socketId: botSeatId, username: botUsername, displayName: bot.name, avatarUrl: ggBotAvatar(bot.avatar), frameEffect: null, title: bot.premise, ready: true, score: 0, hp: 2000, eliminated: false, seatToken: generateSeatToken(), disconnectedAt: null, bot }],
      ]),
      status: 'lobby',
      currentRound: 0,
      panoramaIds,
      settings,
      botMatch: { matchRef, botKey: bot.key, userId: user.id, username: sanitized, settled: false },
    })

    socket.data.roomCode = code
    socket.join(code)

    try {
      await prisma.room.create({
        data: {
          code,
          name: `Bot: ${bot.name}`,
          hostId: user.id,
          maxPlayers: 2,
          currentPlayers: 2,
          isPrivate: true,
          status: 'waiting',
          gamemode: 'standard',
          rounds: roundCount,
          timePerRound: perRound,
        },
      })
    } catch { /* the DB row is only a shell for the browser list */ }

    socket.emit('seat_token', { roomCode: code, seatToken })
    socket.emit('bot_match:started', { roomCode: code, botKey: bot.key, matchRef })
    io!.to(code).emit('room_updated', getRoomState(rooms.get(code)!))
    cb(true, code)
  })
}
