import { randomBytes } from 'crypto'
import { prisma } from '@/lib/prisma'
import { ROUNDS_PER_GAME } from '@/lib/constants'
import { DEFAULT_START_HP, QUICK_MATCH_START_MS, type QuickMatchMode, type RoomSettings } from '@/lib/versusTypes'
import { MODE_RULES, sanitizeQuickMatchMode } from '@/lib/versusModes'
import { getBot, closestBot } from '@/lib/bots/roster'
import { ggBotAvatar } from '@/lib/ggAssets'
import { io, type VersusSocket } from './io'
import { getUserCosmetics } from './cosmetics'
import { getRoomState } from './roomView'
import { pickRandomPanoramaIds, panoramaCountFor } from './panoramaPool'
import {
  rooms,
  quickMatchQueue,
  emitQuickMatchCounts,
  type QuickMatchEntry,
  quickMatchTimers,
  QUICK_MATCH_TIMEOUT_MS,
  clearQuickMatchTimer,
  generateRoomCode,
  generateSeatToken,
  serverState,
  DRAINING_MESSAGE,
  accountInRunningMatch,
  ownRoom,
  IN_OTHER_MATCH_MESSAGE,
} from './roomState'
import { sanitizeGamemode, sanitizeTimePerRound } from './sanitize'
import { startLobbyCountdown } from './lobbyStart'
import { busySockets, leaveQuickMatchQueue, releaseSeat } from './roomLifecycleHandlers'
import { normalizeSettings } from './modes'
import { newQuickRated } from './quickRating'
import type { RoomData } from './types'

type QueueEntry = QuickMatchEntry

const QUICK_SETTINGS: RoomSettings = {
  gamemode: 'standard',
  restriction: 'none',
  maxPlayers: 2,
  rounds: 5,
  timePerRound: 60,
  modifiers: [],
  guessStress: false,
  guessStressPercent: 25,
  startHp: DEFAULT_START_HP,
  // Off in quick match; the host may switch them on in the lobby.
  powerUps: false,
}

/** A quick match's settings: Klasyk as it always was, or Blitz on its fixed clock. */
function quickSettings(mode: QuickMatchMode): RoomSettings {
  return normalizeSettings({ ...QUICK_SETTINGS, gamemode: mode, modifiers: [] })
}

const QUICK_ROOM_NAME: Record<QuickMatchMode, string> = {
  standard: 'Szybka Gra 1v1',
  blitz: 'Szybki Blitz 1v1',
}

/** A queued socket that is still connected and not seated anywhere. */
function availableSocket(id: string): VersusSocket | undefined {
  const s = io?.sockets.sockets.get(id)
  if (!s || !s.connected || s.data.roomCode) return undefined
  return s
}

function emitQueueCount(): void {
  emitQuickMatchCounts()
}

/** Arm the "nobody came, want a bot?" offer for a queued socket. */
function armNoOpponentTimer(socket: VersusSocket, username: string): void {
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
        const u = await prisma.user.findUnique({ where: { username }, select: { botElo: true } })
        if (u) elo = u.botElo
      } catch { /* the rating is a nicety; the offer still stands without it */ }

      socket.emit('quickMatch:noOpponent', {
        suggestedBotKey: closestBot(elo).key,
        waitedMs: QUICK_MATCH_TIMEOUT_MS,
      })
    }, QUICK_MATCH_TIMEOUT_MS),
  )
}

/** Put a socket back at the front of the queue after a failed pairing. */
function requeueFront(socket: VersusSocket, entry: QueueEntry): void {
  const rest = Array.from(quickMatchQueue.entries()).filter(([id]) => id !== socket.id)
  quickMatchQueue.clear()
  quickMatchQueue.set(socket.id, entry)
  for (const [id, e] of rest) quickMatchQueue.set(id, e)
  socket.join('quickMatchQueue')
  armNoOpponentTimer(socket, entry.username)
}

/**
 * Pair the two oldest live entries of one mode's queue.
 *
 * Both sockets are checked again AFTER the awaits: a player who closed the
 * tab during them used to get a seat that holdSeat never saw, and a dead seat
 * in a 2-seat room is a match nobody can finish.
 */
async function tryMatch(mode: QuickMatchMode): Promise<void> {
  for (const id of Array.from(quickMatchQueue.keys())) {
    if (!availableSocket(id)) { quickMatchQueue.delete(id); clearQuickMatchTimer(id) }
  }
  const waiting = Array.from(quickMatchQueue.entries()).filter(([, e]) => e.mode === mode)
  if (waiting.length < 2) { emitQueueCount(); return }

  const [[id1, p1], [id2, p2]] = waiting.slice(0, 2) as [[string, QueueEntry], [string, QueueEntry]]
  quickMatchQueue.delete(id1)
  quickMatchQueue.delete(id2)
  clearQuickMatchTimer(id1)
  clearQuickMatchTimer(id2)
  io?.sockets.sockets.get(id1)?.leave('quickMatchQueue')
  io?.sockets.sockets.get(id2)?.leave('quickMatchQueue')
  emitQueueCount()

  const settings: RoomSettings = quickSettings(mode)
  let selected: number[] = []
  let c1: Awaited<ReturnType<typeof getUserCosmetics>> | null = null
  let c2: Awaited<ReturnType<typeof getUserCosmetics>> | null = null
  try {
    ;[selected, c1, c2] = await Promise.all([
      pickRandomPanoramaIds(settings.rounds),
      getUserCosmetics(p1.username),
      getUserCosmetics(p2.username),
    ])
  } catch { /* handled as "no panoramas" below */ }

  const s1 = availableSocket(id1)
  const s2 = availableSocket(id2)
  if (!s1 || !s2 || !c1 || !c2 || selected.length === 0 || serverState.draining) {
    // Whoever is still here goes back to the front of the line.
    if (s2) requeueFront(s2, p2)
    if (s1) requeueFront(s1, p1)
    if (selected.length === 0 && !serverState.draining) {
      s1?.emit('error', 'Brak dostępnych panoram')
      s2?.emit('error', 'Brak dostępnych panoram')
    }
    if (serverState.draining) {
      for (const s of [s1, s2]) if (s) { leaveQuickMatchQueue(s); s.emit('error', DRAINING_MESSAGE) }
    }
    emitQueueCount()
    return
  }

  const code = generateRoomCode()
  const seat1 = generateSeatToken()
  const seat2 = generateSeatToken()

  /* Both seated ready, and the game starts on its own after a short beat.
     Quick-match rooms used to seat both players unready, and a start then
     needed both to find the button (or the host to sit through 60 s). */
  const room: RoomData = {
    code,
    hostSocketId: id1,
    hostUserId: p1.userId,
    kind: 'quick' as const,
    isPrivate: true,
    mutedUsernames: new Set<string>(),
    players: new Map([
      [id1, { socketId: id1, username: p1.username, userId: p1.userId, ...c1, ready: true, score: 0, hp: settings.startHp, eliminated: false, eliminatedAtRound: null, seatToken: seat1, disconnectedAt: null }],
      [id2, { socketId: id2, username: p2.username, userId: p2.userId, ...c2, ready: true, score: 0, hp: settings.startHp, eliminated: false, eliminatedAtRound: null, seatToken: seat2, disconnectedAt: null }],
    ]),
    status: 'lobby' as const,
    currentRound: 0,
    panoramaIds: selected,
    settings,
    settingsVersion: 0,
    modeState: {},
    quickRated: newQuickRated(p1.userId, p2.userId),
  }
  rooms.set(code, room)

  s1.data.roomCode = code; s1.join(code)
  s2.data.roomCode = code; s2.join(code)

  s1.emit('seat_token', { roomCode: code, seatToken: seat1 })
  s2.emit('seat_token', { roomCode: code, seatToken: seat2 })
  s1.emit('quickMatch:found', { roomCode: code })
  s2.emit('quickMatch:found', { roomCode: code })
  startLobbyCountdown(room, code, QUICK_MATCH_START_MS)
  io!.to(code).emit('room_updated', getRoomState(room))

  prisma.room.create({
    data: {
      code,
      name: QUICK_ROOM_NAME[mode],
      hostId: 0,
      maxPlayers: 2,
      currentPlayers: 2,
      isPrivate: true,
      status: 'waiting',
      gamemode: settings.gamemode,
      rounds: settings.rounds,
      timePerRound: settings.timePerRound,
    },
  }).then(() => {
    if (!rooms.has(code)) prisma.room.deleteMany({ where: { code } }).catch(() => {})
  }).catch(() => {})
}

/** Registrar for matchmaking socket events. */
export function registerMatchmakingHandlers(socket: VersusSocket): void {
  // ── Quick Match ───────────────────────────────────────────────────────────

  socket.on('quickMatch:join', async (data) => {
    // Authenticated identity only (socket/auth.ts); the payload's username is ignored.
    // `mode` picks the queue (Klasyk or Blitz); anything else is Klasyk.
    const mode = sanitizeQuickMatchMode((data as { mode?: unknown } | undefined)?.mode)
    const userId = socket.data.userId
    const username = socket.data.username
    if (!userId || !username) { socket.emit('error', 'Zaloguj się, żeby grać'); return }
    if (serverState.draining) { socket.emit('error', DRAINING_MESSAGE); return }
    // One match per account: not from a second tab while the first plays.
    if (accountInRunningMatch(userId, ownRoom(socket))) { socket.emit('error', IN_OTHER_MATCH_MESSAGE); return }
    // One queue entry per account, so two tabs cannot be matched against each
    // other and paid twice for one game. A stale entry from a dead socket of
    // the same account just goes.
    for (const [id, entry] of quickMatchQueue) {
      if (id === socket.id || entry.userId !== userId) continue
      if (availableSocket(id)) { socket.emit('error', 'Już szukasz gry w innej karcie'); return }
      quickMatchQueue.delete(id)
      clearQuickMatchTimer(id)
    }

    // Queueing is leaving whatever room this socket was in. The old seat used
    // to be orphaned when `roomCode` was overwritten by the match.
    releaseSeat(socket)

    // A re-join (switching Klasyk to Blitz while queued) moves to the back
    // of the other mode's line.
    quickMatchQueue.delete(socket.id)
    quickMatchQueue.set(socket.id, { socketId: socket.id, username, userId, mode })
    socket.join('quickMatchQueue')
    emitQueueCount()
    // Offer a bot if nobody turns up, instead of waiting forever.
    armNoOpponentTimer(socket, username)

    await tryMatch(mode)
  })

  socket.on('quickMatch:cancel', () => {
    leaveQuickMatchQueue(socket)
    emitQueueCount()
  })

  // -- Bot match -------------------------------------------------------------

  socket.on('bot_match:start', async (data, cb) => {
    const ack = typeof cb === 'function' ? cb : () => {}
    const { botKey, rounds, timePerRound, gamemode: rawMode } = (data && typeof data === 'object' ? data : {}) as { botKey?: unknown; rounds?: unknown; timePerRound?: unknown; gamemode?: unknown }
    const bot = typeof botKey === 'string' ? getBot(botKey) : undefined
    if (!bot) { ack(false, 'Nie ma takiego przeciwnika'); return }
    if (serverState.draining) { ack(false, DRAINING_MESSAGE); return }

    // Authenticated identity only (socket/auth.ts). The payload's username used
    // to decide whose rating this match writes to.
    const authedId = socket.data.userId
    const username = socket.data.username
    if (!authedId || !username) { ack(false, 'Zaloguj się, żeby grać'); return }
    if (accountInRunningMatch(authedId, ownRoom(socket))) { ack(false, IN_OTHER_MATCH_MESSAGE); return }
    if (busySockets.has(socket)) { ack(false, 'Chwileczkę, poprzednia akcja jeszcze trwa'); return }

    busySockets.add(socket)
    try {
      // Only the modes a bot can play (Klasyk, Pojedynek); anything else is Klasyk.
      const asked = sanitizeGamemode(rawMode)
      const gamemode = MODE_RULES[asked].botMatch ? asked : 'standard'
      const roundsNum = typeof rounds === 'number' && Number.isFinite(rounds) ? rounds : ROUNDS_PER_GAME
      // A duel may run uncapped (0): it ends when one side is out of HP.
      const roundCount = Math.min(10, Math.max(MODE_RULES[gamemode].roundsAreCap ? 0 : 1, Math.trunc(roundsNum)))
      const perRound = sanitizeTimePerRound(timePerRound)

      const [user, panoramaIds, cosmetics] = await Promise.all([
        prisma.user.findUnique({ where: { id: authedId }, select: { id: true, isBanned: true } }),
        pickRandomPanoramaIds(panoramaCountFor({ gamemode, rounds: roundCount })),
        getUserCosmetics(username),
      ])
      if (!user || user.isBanned) { ack(false, 'Konto zablokowane lub nieznane'); return }
      if (panoramaIds.length === 0) { ack(false, 'Brak dostępnych panoram'); return }
      if (!socket.connected) return
      if (serverState.draining) { ack(false, DRAINING_MESSAGE); return }

      // Leave whatever room or queue this socket was in, so it cannot hold
      // two seats. After the awaits, so a failed start keeps the old seat.
      leaveQuickMatchQueue(socket)
      releaseSeat(socket)

      const code = generateRoomCode()
      const matchRef = randomBytes(16).toString('hex')
      const seatToken = generateSeatToken()

      /* The bot's map key is namespaced so it can never collide with a socket id
         (socket.io ids are ~20-char base64url), and its username is prefixed
         with '#' (not a legal username) so that even if a payout path were
         ever reached by accident, the `findUnique({ where: { username } })`
         behind it resolves to nothing and the bot earns nothing. */
      const botSeatId = `bot:${bot.key}:${code}`
      const botUsername = `#bot:${bot.key}`

      const settings: RoomSettings = normalizeSettings({
        // `standard` or `duel` (MODE_RULES[...].botMatch): best_score
        // eliminates the lower scorer every round, so at 1v1 the match would
        // end after round one.
        gamemode,
        restriction: 'none',
        maxPlayers: 2,
        rounds: roundCount,
        timePerRound: perRound,
        modifiers: [],
        guessStress: false,
        guessStressPercent: 25,
        startHp: DEFAULT_START_HP,
      }, { botMatch: true })

      rooms.set(code, {
        code,
        hostSocketId: socket.id,
        hostUserId: user.id,
        kind: 'bot',
        isPrivate: true,
        mutedUsernames: new Set(),
        players: new Map([
          [socket.id, { socketId: socket.id, username, userId: user.id, ...cosmetics, ready: false, score: 0, hp: settings.startHp, eliminated: false, eliminatedAtRound: null, seatToken, disconnectedAt: null }],
          // `ready: true` is load-bearing: a bot has no socket to emit
          // `set_ready`, so without it the all-ready start path can never fire
          // and the lobby waits for a readiness that will never arrive.
          /* `avatarUrl` is the bot's real portrait, not null. With null,
             UserAvatar falls back to the first letter of the username, and the
             username is namespaced `#bot:weglarz`, so every bot rendered as a
             grey "#" in the roster, the live ranking and on the podium. */
          [botSeatId, { socketId: botSeatId, username: botUsername, displayName: bot.name, avatarUrl: ggBotAvatar(bot.avatar), frameEffect: null, title: bot.premise, ready: true, score: 0, hp: settings.startHp, eliminated: false, eliminatedAtRound: null, seatToken: generateSeatToken(), disconnectedAt: null, bot }],
        ]),
        status: 'lobby',
        currentRound: 0,
        panoramaIds,
        settings,
        settingsVersion: 0,
        modeState: {},
        botMatch: { matchRef, botKey: bot.key, userId: user.id, username, settled: false },
      })

      socket.data.roomCode = code
      socket.join(code)

      socket.emit('seat_token', { roomCode: code, seatToken })
      socket.emit('bot_match:started', { roomCode: code, botKey: bot.key, matchRef })
      io!.to(code).emit('room_updated', getRoomState(rooms.get(code)!))
      ack(true, code)

      prisma.room.create({
        data: {
          code,
          name: `Bot: ${bot.name}`,
          hostId: user.id,
          maxPlayers: 2,
          currentPlayers: 2,
          isPrivate: true,
          status: 'waiting',
          gamemode: settings.gamemode,
          rounds: roundCount,
          timePerRound: perRound,
        },
      }).then(() => {
        if (!rooms.has(code)) prisma.room.deleteMany({ where: { code } }).catch(() => {})
      }).catch(() => { /* the DB row is only a shell for the browser list */ })
    } catch {
      ack(false, 'Nie udało się rozpocząć gry z botem')
    } finally {
      busySockets.delete(socket)
    }
  })
}
