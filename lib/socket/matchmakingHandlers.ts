import { randomBytes } from 'crypto'
import { prisma } from '@/lib/prisma'
import { ROUNDS_PER_GAME } from '@/lib/constants'
import { DEFAULT_START_HP, QUICK_MATCH_START_MS, type QuickMatchMode, type RoomSettings } from '@/lib/versusTypes'
import { MODE_RULES, QUICK_MATCH_MODES, sanitizeQuickMatchMode } from '@/lib/versusModes'
import { QUICK_LOOK_AGAIN_MS, QUICK_NO_PANORAMA_WAIT_MS, QUICK_RATING_READS_PER_MINUTE, QUICK_RATING_START } from '@/lib/versusRating'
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
import { pairQueue } from './quickPairing'
import { newQuickRated } from './quickRating'
import { allow } from './social'
import type { RoomData } from './types'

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
  // Off, and like the rest of these nobody can change it in the lobby.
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

/**
 * Where the queue gets a rating. The database, always, on the server. Swappable
 * only so that quickPairingHeadless.ts can hold a read up or let it fail.
 */
export const ratingSource = {
  read: async (userId: number): Promise<number | undefined> =>
    (await prisma.user.findUnique({ where: { id: userId }, select: { quickRating: true } }))?.quickRating,
}

/**
 * What the queue pairs by. Nothing here may keep anybody from playing, so if the
 * database does not answer it is the start value. The same goes for an account
 * that joins over and over: joining is free for a script, and the whole site
 * shares 3 database connections (lib/prisma.ts).
 */
async function readRating(userId: number): Promise<number> {
  if (!allow(userId, 'quickMatch:rating', QUICK_RATING_READS_PER_MINUTE, 60_000)) return QUICK_RATING_START
  try {
    return (await ratingSource.read(userId)) ?? QUICK_RATING_START
  } catch {
    return QUICK_RATING_START
  }
}

/**
 * The bot to offer: one near the player's own level, so the offer is a real
 * match rather than a random difficulty. The bot ladder knows that level best;
 * for somebody who is not on it yet, the quick match rating has to do.
 */
export async function suggestBot(userId: number): Promise<string> {
  let rating = QUICK_RATING_START
  try {
    const u = await prisma.user.findUnique({
      where: { id: userId },
      select: { botElo: true, botMatchesPlayed: true, quickRating: true },
    })
    if (u) rating = u.botMatchesPlayed > 0 ? u.botElo : u.quickRating
  } catch { /* the rating is a nicety; the offer still stands without it */ }
  return closestBot(rating).key
}

/** Arm the "nobody came, want a bot?" offer. The player stays in the queue with it. */
function armNoOpponentTimer(socket: VersusSocket, entry: QuickMatchEntry, delayMs = QUICK_MATCH_TIMEOUT_MS): void {
  clearQuickMatchTimer(socket.id)
  quickMatchTimers.set(
    socket.id,
    setTimeout(async () => {
      quickMatchTimers.delete(socket.id)
      const suggestedBotKey = await suggestBot(entry.userId)
      if (quickMatchQueue.get(socket.id) !== entry) return
      // Somebody was found this very moment. If that falls through, ask then.
      if (entry.pairing) { armNoOpponentTimer(socket, entry, QUICK_LOOK_AGAIN_MS); return }
      socket.emit('quickMatch:noOpponent', { suggestedBotKey, waitedMs: QUICK_MATCH_TIMEOUT_MS })
    }, delayMs),
  )
}

let watch: ReturnType<typeof setInterval> | undefined

/**
 * The windows in pairQueue grow without anybody joining, so while two or more
 * people wait in one queue it is looked at again every second. drainSockets
 * switches this off, and it does not keep the process alive.
 */
export function watchQuickMatchQueue(on: boolean): void {
  if (on && !watch) {
    watch = setInterval(matchWaiting, QUICK_LOOK_AGAIN_MS)
    watch.unref()
  } else if (!on && watch) {
    clearInterval(watch)
    watch = undefined
  }
}

/** For the headless test: is that timer running? */
export function queueIsWatched(): boolean {
  return watch !== undefined
}

/** No pairing before this moment (performance.now()): there was nothing to play. */
let noPanoramaUntil = 0

/** Start a match for every two people who fit right now (quickPairing.ts). */
function matchWaiting(): void {
  let changed = false
  for (const id of Array.from(quickMatchQueue.keys())) {
    if (!availableSocket(id)) { quickMatchQueue.delete(id); clearQuickMatchTimer(id); changed = true }
  }
  const now = performance.now()
  const waiting = Array.from(quickMatchQueue.values())
    .filter((e): e is QuickMatchEntry & { rating: number } => e.rating !== null && !e.pairing)
  const pairs = now < noPanoramaUntil ? [] : pairQueue(waiting, now)
  for (const [p1, p2] of pairs) {
    p1.pairing = true
    p2.pairing = true
    changed = true
    void tryMatch(p1, p2)
  }
  if (changed) emitQueueCount()
  watchQuickMatchQueue(QUICK_MATCH_MODES.some((mode) => waiting.filter((e) => e.mode === mode && !e.pairing).length > 1))
}

/**
 * Seat two people the queue paired; the one who waited longer is the host.
 *
 * Both are checked again AFTER the awaits: a player who closed the tab during
 * them used to get a seat that holdSeat never saw, and a dead seat in a 2-seat
 * room is a match nobody can finish. Being out of the queue counts as gone too:
 * they cancelled, switched queues, sat down elsewhere, or the server is
 * draining (drainSockets has told them). Whoever is left still has their place
 * in the queue and the time they have waited.
 */
async function tryMatch(p1: QuickMatchEntry, p2: QuickMatchEntry): Promise<void> {
  const [id1, id2, mode] = [p1.socketId, p2.socketId, p1.mode]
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

  const s1 = quickMatchQueue.get(id1) === p1 ? availableSocket(id1) : undefined
  const s2 = quickMatchQueue.get(id2) === p2 ? availableSocket(id2) : undefined
  p1.pairing = false
  p2.pairing = false
  if (!s1 || !s2 || !c1 || !c2 || selected.length === 0) {
    if (selected.length === 0) {
      noPanoramaUntil = performance.now() + QUICK_NO_PANORAMA_WAIT_MS
      s1?.emit('error', 'Brak dostępnych panoram')
      s2?.emit('error', 'Brak dostępnych panoram')
    }
    emitQueueCount()
    // Somebody else may fit whoever is left.
    matchWaiting()
    return
  }
  for (const s of [s1, s2]) {
    quickMatchQueue.delete(s.id)
    clearQuickMatchTimer(s.id)
    s.leave('quickMatchQueue')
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

    // In the queue at once, so that whatever happens while the rating is read
    // finds it there: a cancel, a drop, a second tab. A re-join (switching
    // Klasyk to Blitz while queued) is a new entry with a new wait.
    const entry: QuickMatchEntry = { socketId: socket.id, username, userId, mode, rating: null, queuedAt: performance.now(), pairing: false }
    quickMatchQueue.set(socket.id, entry)
    socket.join('quickMatchQueue')
    emitQueueCount()
    // Offer a bot if nobody turns up, instead of waiting forever.
    armNoOpponentTimer(socket, entry)

    const rating = await readRating(userId)
    // Gone, or queued again, in the meantime: this entry is not in use any more.
    if (quickMatchQueue.get(socket.id) !== entry) return
    entry.rating = rating
    matchWaiting()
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
