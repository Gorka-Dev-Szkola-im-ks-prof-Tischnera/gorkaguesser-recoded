import type { Server as HTTPServer } from 'http'
import { randomBytes } from 'crypto'
import { Server as SocketIOServer } from 'socket.io'
import { prisma } from './prisma'
import { calculateRoundScore, coinsFromScore, xpFromCoins } from './scoreUtils'
import { handleLevelUp } from './levelUtils'
import { buildQuestProgressUpdates } from './questProgress'
import { ensureQuestWindows } from './questWindows'
import { STREAK_SELECT, planStreakTouch } from './streak'
import { utcDayKey } from './dayUtils'
import { ROUNDS_PER_GAME } from './constants'
import { calcXpBoost, calcCoinsBoost, calcGemsBoostFromRestriction, calcGemsBoostFromTime, MODIFIERS, type ModifierKey } from './gameSettings'
import { getBot, closestBot, type BotDefinition } from './bots/roster'
import { ggBotAvatar } from './ggAssets'
import { computeBotGuess, botThinkDelay, pickTaunt, tauntBucketForScore } from './bots/botGuess'
import { applyElo, botPayout, type MatchResult } from './bots/elo'
import { planGrant } from './grants'
import type {
  ClientToServerEvents,
  PlayerFinalResult,
  PlayerRoundResult,
  RoomSettings,
  RoomState,
  RoomStatus,
  ServerToClientEvents,
} from './versusTypes'

// ── Constants ──────────────────────────────────────────────────────────────────

const VALID_GAMEMODES = ['standard', 'health_loss', 'best_score'] as const
const VALID_RESTRICTIONS = ['none', 'no_zoom', 'no_move', 'no_move_no_zoom'] as const
const VALID_MODIFIERS = new Set(Object.keys(MODIFIERS))

function sanitizeChat(raw: unknown): string {
  return String(raw ?? '').replace(/[<>&"'`]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c] ?? c)).trim().slice(0, 200)
}

function sanitizeGamemode(raw: unknown): RoomSettings['gamemode'] {
  return (VALID_GAMEMODES as readonly string[]).includes(String(raw)) ? raw as RoomSettings['gamemode'] : 'standard'
}

function sanitizeRestriction(raw: unknown): RoomSettings['restriction'] {
  return (VALID_RESTRICTIONS as readonly string[]).includes(String(raw)) ? raw as RoomSettings['restriction'] : 'none'
}

function sanitizeModifiers(raw: unknown): ModifierKey[] {
  if (!Array.isArray(raw)) return []
  return (raw as unknown[]).filter((m): m is ModifierKey => typeof m === 'string' && VALID_MODIFIERS.has(m))
}

// ── Types ─────────────────────────────────────────────────────────────────────

/**
 * The wire contract now lives in `lib/versusTypes.ts` so the client imports the
 * same definitions instead of maintaining a second, drifting copy.
 *
 * `PlayerState` deliberately stays here: it carries the in-flight guess, the
 * seat token and the disconnect clock, none of which may ever reach a client.
 * `getRoomState` is the only place that converts it to the public shape.
 */
interface SocketData {
  roomCode?: string
  chatTimestamps?: number[]
}

interface PlayerState {
  socketId: string
  username: string
  displayName: string
  avatarUrl?: string | null
  frameEffect?: string | null
  title?: string | null
  ready: boolean
  guess?: { x: number; y: number; floor: number; submittedAt: number }
  score: number
  hp: number
  eliminated: boolean
  /**
   * Bearer token for this seat. Lets a player reclaim their scoring slot after
   * a refresh or a dropped connection. MUST be stripped in `getRoomState` —
   * broadcasting it would hand every player everyone else's seat, and
   * `finishGame` pays out by username.
   */
  seatToken: string
  /** When the socket went away, or null while connected. */
  disconnectedAt: number | null
  /**
   * Set when this seat is a roster bot rather than a person.
   *
   * An explicit flag, never inferred from "has no live socket": a real player
   * inside their reconnect grace also has no live socket, and conflating the
   * two is what would break the capacity gate, the host handover and the
   * early-resolve set all at once.
   *
   * MUST be stripped in `getRoomState` — the wire carries `isBot`/`botKey`, not
   * the whole definition with its taunt pools.
   */
  bot?: BotDefinition
}

/** The bookkeeping a bot match needs beyond an ordinary room. */
interface BotMatchState {
  /** Idempotency key, minted at creation. Settling is keyed on it. */
  matchRef: string
  botKey: string
  /** The human. Bot matches are strictly 1v1. */
  userId: number
  username: string
  /** Set once the result has been written, so a double finish cannot re-rate. */
  settled: boolean
  /** Pending think-timer, cleared on teardown. */
  guessTimer?: ReturnType<typeof setTimeout>
}

interface RoomData {
  code: string
  hostSocketId: string
  mutedUsernames: Set<string>
  players: Map<string, PlayerState>
  status: RoomStatus
  currentRound: number
  panoramaIds: number[]
  settings: RoomSettings
  guessTimeout?: ReturnType<typeof setTimeout>
  countdownTimer?: ReturnType<typeof setTimeout>
  resolveTimer?: ReturnType<typeof setTimeout>
  countdownEndsAt?: number
  roundEndsAt?: number
  /** Present only for a match against a roster bot. */
  botMatch?: BotMatchState
}


// ── Global State ───────────────────────────────────────────────────────────────

const rooms = new Map<string, RoomData>()
const quickMatchQueue = new Map<string, { socketId: string; username: string }>()

/**
 * Per-socket "nobody came" timers for quick match.
 *
 * The socket queue had no timeout at all: a lone player sat in it indefinitely,
 * and the only ways out were the Cancel button and disconnecting. Meanwhile the
 * separate HTTP matchmaker behind /queue fell back to a *solo* game, which is
 * not what anyone queueing for 1v1 asked for. After this window the player is
 * offered a bot instead.
 */
const quickMatchTimers = new Map<string, ReturnType<typeof setTimeout>>()
const QUICK_MATCH_TIMEOUT_MS = 25_000

function clearQuickMatchTimer(socketId: string): void {
  const t = quickMatchTimers.get(socketId)
  if (t) { clearTimeout(t); quickMatchTimers.delete(socketId) }
}

// Hard cap on rounds for any single game. Elimination modes (health_loss /
// best_score) keep picking new panoramas each round, so without a ceiling a
// stuck game would grow room.panoramaIds — and re-arm its timer chain — forever.
const MAX_ROUNDS = 50

// Count players in a room whose socket is still connected. A room with zero
// connected players is dead and must be torn down, even if a 'disconnect' event
// never fired — network drops, killed tabs and backgrounded mobile clients can
// silently orphan a room and leave its self-rescheduling timers running.
function connectedPlayerCount(room: RoomData): number {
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
function occupiedSeatCount(room: RoomData): number {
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
function humanSeatCount(room: RoomData): number {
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
function roomIsAbandoned(room: RoomData): boolean {
  if (connectedPlayerCount(room) > 0) return false
  if (room.botMatch && humanSeatCount(room) > 0) return false
  return true
}

// Fully tear a room down: clear every pending timer and drop the map entry so
// the RoomData (players Map, mutedUsernames Set, panoramaIds array) is GC-able.
function destroyRoom(code: string): void {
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
function generateSeatToken(): string {
  return randomBytes(24).toString('hex')
}

function generateRoomCode(): string {
  let code: string
  let attempts = 0
  do {
    code = randomBytes(3).toString('hex').toUpperCase()
    attempts++
  } while (rooms.has(code) && attempts < 10)
  return code!
}

function sanitizeUsername(raw: unknown): string {
  return String(raw ?? '').replace(/[<>"'&]/g, '').trim().slice(0, 32) || 'Gracz'
}

function isValidCoord(v: unknown): v is number {
  return typeof v === 'number' && isFinite(v) && v >= 0 && v <= 5000
}

function fisherYates<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

async function getUserCosmetics(username: string): Promise<{ displayName: string; avatarUrl: string | null; frameEffect: string | null; title: string | null }> {
  try {
    const user = await prisma.user.findUnique({
      where: { username },
      select: { displayName: true, avatarUrl: true, equippedFrameId: true, equippedTitleId: true },
    })
    if (!user) return { displayName: username, avatarUrl: null, frameEffect: null, title: null }

    // Batch both item lookups into one query instead of two sequential findUnique calls
    const ids = [user.equippedFrameId, user.equippedTitleId].filter((id): id is number => id != null)
    const items = ids.length
      ? await prisma.shopItem.findMany({ where: { id: { in: ids } }, select: { id: true, frameEffect: true, name: true } })
      : []
    const itemMap = new Map(items.map(i => [i.id, i]))

    return {
      displayName: user.displayName || username,
      avatarUrl: user.avatarUrl ?? null,
      frameEffect: user.equippedFrameId ? ((itemMap.get(user.equippedFrameId) as { frameEffect: string | null } | undefined)?.frameEffect ?? null) : null,
      title: user.equippedTitleId ? (itemMap.get(user.equippedTitleId)?.name ?? null) : null,
    }
  } catch (e) {
    console.error('[getUserCosmetics] failed for', username, e)
    return { displayName: username, avatarUrl: null, frameEffect: null, title: null }
  }
}

function getRoomState(room: RoomData): RoomState {
  const hostPlayer = room.players.get(room.hostSocketId)
  return {
    code: room.code,
    hostUsername: hostPlayer?.username ?? '',
    // `seatToken` MUST come out here. It is a bearer credential for a scoring
    // seat, and this object goes to every player in the room — leaking it would
    // let anyone reclaim anyone else's seat, and `finishGame` pays by username.
    // `guess` comes out for the obvious reason: it is the answer.
    // `bot` comes out too: it carries the whole roster definition including the
    // taunt pools, and the client only needs to know that this seat is a bot
    // and which portrait to draw.
    players: Array.from(room.players.values()).map(({ guess, seatToken, disconnectedAt, bot, ...p }) => ({
      ...p,
      disconnected: disconnectedAt !== null,
      isBot: bot !== undefined,
      botKey: bot?.key,
    })),
    status: room.status,
    currentRound: room.currentRound,
    totalRounds: room.panoramaIds.length,
    settings: room.settings,
    countdownEndsAt: room.countdownEndsAt,
  }
}

function xpMultiplierForPlayers(playerCount: number): number {
  return 1 + Math.max(0, playerCount - 1) * 0.1
}

function gemsFromScore(totalScore: number, settings: RoomSettings): number {
  const base = Math.floor(totalScore / 500)
  const restrictionBoost = calcGemsBoostFromRestriction(settings.restriction)
  const timeBoost = calcGemsBoostFromTime(settings.timePerRound)
  const gamemodeBoost = settings.gamemode === 'health_loss' ? 0.25 : settings.gamemode === 'best_score' ? 0.20 : 0
  return Math.max(0, Math.ceil(base * (1 + restrictionBoost + timeBoost + gamemodeBoost)))
}

// ── Socket.IO ─────────────────────────────────────────────────────────────────

let io: SocketIOServer | null = null

export function getSocketIO(server?: HTTPServer): SocketIOServer | null {
  if (!server) return io
  if (io) return io

  io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(server, {
    path: '/api/socket',
    cors: {
      origin: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
      methods: ['GET', 'POST'],
    },
    pingTimeout: 20000,
    pingInterval: 25000,
  })

  // Clear stale DB rooms from any previous server run — in-memory state was lost
  prisma.room.deleteMany({ where: { status: { in: ['waiting', 'playing'] } } }).catch(() => {})

  // Janitor: every 60s, evict any room with zero connected players and prune
  // queue entries whose socket is gone. This is the safety net that caps
  // in-memory state regardless of any missed 'disconnect' — without it,
  // orphaned rooms keep their timer chains alive and RAM climbs at zero traffic.
  // Created exactly once thanks to the `if (io) return io` guard above.
  setInterval(() => {
    for (const [code, room] of rooms) {
      // roomIsAbandoned, not connectedPlayerCount: a bot match whose human is
      // mid-reconnect has zero connected sockets and is still a live game.
      if (roomIsAbandoned(room)) destroyRoom(code)
    }
    for (const id of quickMatchQueue.keys()) {
      if (!io!.sockets.sockets.has(id)) quickMatchQueue.delete(id)
    }
  }, 60_000).unref()

  io.on('connection', (socket) => {
    // ── Create Room ───────────────────────────────────────────────────────────

    socket.on('create_room', async (data, cb) => {
      if (socket.data.roomCode) return

      // Verify username exists and is not banned
      const hostUsername = sanitizeUsername(data.username)
      const dbUser = await prisma.user.findUnique({ where: { username: hostUsername }, select: { isBanned: true } })
      if (!dbUser || dbUser.isBanned) { socket.emit('error', 'Konto zablokowane lub nieznane'); return }

      const totalRounds = Math.min(Math.max(1, data.rounds ?? ROUNDS_PER_GAME), 20)
      const selected = await prisma.$queryRaw<{ id: number }[]>`
        SELECT id FROM "Panorama" WHERE "isActive" = true AND NOT (x = 0 AND y = 0) ORDER BY RANDOM() LIMIT ${totalRounds}
      `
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
          { socketId: socket.id, username: hostUsername, ...hostCosmetics, ready: false, score: 0, hp: 2000, eliminated: false, seatToken: hostSeatToken, disconnectedAt: null },
        ]]),
        status: 'lobby',
        currentRound: 0,
        panoramaIds: (selected as { id: number }[]).map((p) => p.id),
        settings,
      })

      try {
        await prisma.room.create({
          data: {
            code,
            name: data.name ?? `Pokój ${sanitizeUsername(data.username)}`,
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

      const joinUsername = sanitizeUsername(data.username)
      const joinDbUser = await prisma.user.findUnique({ where: { username: joinUsername }, select: { isBanned: true } })
      if (!joinDbUser || joinDbUser.isBanned) return cb(false, 'Konto zablokowane lub nieznane')

      const joinCosmetics = await getUserCosmetics(joinUsername)
      const joinSeatToken = generateSeatToken()
      room.players.set(socket.id, {
        socketId: socket.id,
        username: joinUsername,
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

    // ── Set Ready ─────────────────────────────────────────────────────────────

    socket.on('set_ready', (ready) => {
      const code = socket.data.roomCode
      if (!code) return
      const room = rooms.get(code)
      if (!room || room.status !== 'lobby') return
      const player = room.players.get(socket.id)
      if (!player) return

      player.ready = ready
      const players = Array.from(room.players.values())
      const isHost = room.hostSocketId === socket.id

      // Host cancels ready → cancel countdown
      if (isHost && !ready && room.countdownTimer) {
        clearTimeout(room.countdownTimer)
        room.countdownTimer = undefined
        room.countdownEndsAt = undefined
        io!.to(code).emit('lobby_countdown_cancelled')
      }

      io!.to(code).emit('room_updated', getRoomState(room))

      // All ≥2 players ready → start immediately
      if (players.length >= 2 && players.every((p) => p.ready)) {
        if (room.countdownTimer) { clearTimeout(room.countdownTimer); room.countdownTimer = undefined }
        room.countdownEndsAt = undefined
        startRound(room, code)
        return
      }

      // Host marked ready with ≥2 players → start 60s countdown
      if (isHost && ready && players.length >= 2 && !room.countdownTimer) {
        const endsAt = Date.now() + 60_000
        room.countdownEndsAt = endsAt
        io!.to(code).emit('lobby_countdown', { endsAt })
        io!.to(code).emit('room_updated', getRoomState(room))
        room.countdownTimer = setTimeout(() => {
          room.countdownTimer = undefined
          room.countdownEndsAt = undefined
          startRound(room, code)
        }, 60_000)
      }
    })

    // ── Submit Guess ──────────────────────────────────────────────────────────

    socket.on('submit_guess', async ({ guessedX, guessedY, guessedFloor }) => {
      const code = socket.data.roomCode
      if (!code) return
      const room = rooms.get(code)
      if (!room) return
      const player = room.players.get(socket.id)
      if (!player) return
      await applyGuess(room, code, player, guessedX, guessedY, guessedFloor)
    })

    // ── Chat (with anti-spam) ─────────────────────────────────────────────────

    socket.on('send_chat', (text) => {
      const code = socket.data.roomCode
      if (!code) return
      const room = rooms.get(code)
      const player = room?.players.get(socket.id)
      if (!player) return
      if (room!.mutedUsernames.has(player.username)) return
      if (/#guest$/.test(player.username)) return

      // Rate limit: max 3 messages per 3 seconds
      const now = Date.now()
      if (!socket.data.chatTimestamps) socket.data.chatTimestamps = []
      socket.data.chatTimestamps = socket.data.chatTimestamps.filter((t: number) => now - t < 3000)
      if (socket.data.chatTimestamps.length >= 3) return
      socket.data.chatTimestamps.push(now)

      const safe = sanitizeChat(text)
      if (!safe) return
      io!.to(code).emit('chat_message', { username: player.username, text: safe, timestamp: now })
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

    // ── Mute Player ───────────────────────────────────────────────────────────

    socket.on('mute_player', (targetUsername) => {
      const code = socket.data.roomCode
      if (!code) return
      const room = rooms.get(code)
      if (!room || room.hostSocketId !== socket.id) return
      room.mutedUsernames.add(targetUsername)
      // Notify the muted player directly so they can show an indicator
      const mutedEntry = Array.from(room.players.values()).find((p) => p.username === targetUsername)
      const mutedSocket = mutedEntry ? io!.sockets.sockets.get(mutedEntry.socketId) : null
      mutedSocket?.emit('you_were_muted')
      io!.to(code).emit('player_muted', targetUsername)
    })

    // ── Change Settings (host only, lobby only) ───────────────────────────────

    socket.on('change_settings', async (data) => {
      const code = socket.data.roomCode
      if (!code) return
      const room = rooms.get(code)
      if (!room || room.status !== 'lobby' || room.hostSocketId !== socket.id) return

      /* A bot match is a rated 1v1 and has to stay one. Two of these settings
         would break that, so the host may not change them there:

         gamemode   `best_score` eliminates the lower scorer every round, so at
                    1v1 the match ends after round one — and would settle a
                    rating on a single guess. Bot matches ship `standard` only.
         maxPlayers raising it opens seats beside the bot. `finishGame` settles
                    the rating from the first non-bot seat, which need not be the
                    rated player, and the bot branch zeroes every player's
                    rewards — so a passer-by would play for nothing.

         Rounds, time, restriction, modifiers and guess stress are all fine: the
         bot reads them the same way a human does. */
      const isBotMatch = room.botMatch !== undefined

      const settingsData = data as typeof data & { restriction?: unknown; guessStress?: unknown; guessStressPercent?: unknown }
      if (data.gamemode && !isBotMatch) room.settings.gamemode = sanitizeGamemode(data.gamemode)
      if (settingsData.restriction) room.settings.restriction = sanitizeRestriction(settingsData.restriction)
      if (data.maxPlayers && !isBotMatch) room.settings.maxPlayers = Math.min(Math.max(2, data.maxPlayers), 16)
      if (data.timePerRound !== undefined) room.settings.timePerRound = Math.max(0, data.timePerRound)
      if (data.modifiers) room.settings.modifiers = sanitizeModifiers(data.modifiers)
      if (settingsData.guessStress !== undefined) room.settings.guessStress = settingsData.guessStress === true
      if (typeof settingsData.guessStressPercent === 'number') room.settings.guessStressPercent = Math.min(75, Math.max(5, settingsData.guessStressPercent))

      // Re-pick panoramas if round count changed
      if (data.rounds !== undefined) {
        const newRounds = Math.min(Math.max(1, data.rounds), 20)
        room.settings.rounds = newRounds
        try {
          const selected = await prisma.$queryRaw<{ id: number }[]>`
            SELECT id FROM "Panorama" WHERE "isActive" = true AND NOT (x = 0 AND y = 0) ORDER BY RANDOM() LIMIT ${newRounds}
          `
          room.panoramaIds = (selected as { id: number }[]).map((p) => p.id)
        } catch {}
      }

      /* Reset ready states when the host changes settings — but never a bot's.
         A bot has no socket, so it cannot re-emit `set_ready`; unreadying one
         means `players.every(p => p.ready)` can never be true again and the
         lobby is frozen for good. Same reason it is constructed `ready: true`. */
      room.players.forEach((p) => { if (!p.bot) p.ready = false })
      const hadCountdown = !!room.countdownTimer
      if (room.countdownTimer) { clearTimeout(room.countdownTimer); room.countdownTimer = undefined; room.countdownEndsAt = undefined }

      io!.to(code).emit('room_updated', getRoomState(room))
      if (hadCountdown) io!.to(code).emit('lobby_countdown_cancelled')
    })

    // ── Suggest Settings (non-host → host) ───────────────────────────────────

    socket.on('suggest_settings', (data) => {
      const code = socket.data.roomCode
      if (!code) return
      const room = rooms.get(code)
      if (!room || room.status !== 'lobby') return
      const player = room.players.get(socket.id)
      if (!player || room.hostSocketId === socket.id) return // host doesn't suggest to themselves

      const suggestion: Parameters<ServerToClientEvents['settings_suggestion']>[0] = {
        fromUsername: player.username,
        settings: {
          ...(data.gamemode ? { gamemode: sanitizeGamemode(data.gamemode) } : {}),
          ...(data.rounds !== undefined ? { rounds: Math.min(Math.max(1, data.rounds), 20) } : {}),
          ...(data.timePerRound !== undefined ? { timePerRound: Math.max(0, data.timePerRound) } : {}),
          ...(data.modifiers ? { modifiers: sanitizeModifiers(data.modifiers) } : {}),
        },
      }

      const hostSocket = io!.sockets.sockets.get(room.hostSocketId)
      hostSocket?.emit('settings_suggestion', suggestion)
    })

    // ── Quick Match ───────────────────────────────────────────────────────────

    socket.on('quickMatch:join', async ({ username }) => {
      const sanitized = sanitizeUsername(username)
      quickMatchQueue.set(socket.id, { socketId: socket.id, username: sanitized })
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
        const [[id1, p1], [id2, p2]] = entries.slice(0, 2) as [[string, { socketId: string; username: string }], [string, { socketId: string; username: string }]]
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
        const selected = await prisma.$queryRaw<{ id: number }[]>`
          SELECT id FROM "Panorama" WHERE "isActive" = true AND NOT (x = 0 AND y = 0) ORDER BY RANDOM() LIMIT 5
        `
        const settings: RoomSettings = { gamemode: 'standard', restriction: 'none', maxPlayers: 2, rounds: 5, timePerRound: 60, modifiers: [], guessStress: false, guessStressPercent: 25 }

        const [c1, c2] = await Promise.all([getUserCosmetics(p1.username), getUserCosmetics(p2.username)])
        const seat1 = generateSeatToken()
        const seat2 = generateSeatToken()

        rooms.set(code, {
          code,
          hostSocketId: id1,
          mutedUsernames: new Set(),
          players: new Map([
            [id1, { socketId: id1, username: p1.username, ...c1, ready: false, score: 0, hp: 2000, eliminated: false, seatToken: seat1, disconnectedAt: null }],
            [id2, { socketId: id2, username: p2.username, ...c2, ready: false, score: 0, hp: 2000, eliminated: false, seatToken: seat2, disconnectedAt: null }],
          ]),
          status: 'lobby',
          currentRound: 0,
          panoramaIds: (selected as { id: number }[]).map((p) => p.id),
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

    socket.on('bot_match:start', async ({ username, botKey, rounds, timePerRound }, cb) => {
      const sanitized = sanitizeUsername(username)
      const bot = getBot(botKey)
      if (!bot) { cb(false, 'Nie ma takiego przeciwnika'); return }

      // The same identity check create_room and join_room do. `quickMatch:join`
      // skips it, which is a separate pre-existing hole -- but a handler that
      // ends up writing to a rating must not repeat it.
      const user = await prisma.user.findUnique({
        where: { username: sanitized },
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

      const selected = await prisma.$queryRaw<{ id: number }[]>`
        SELECT id FROM "Panorama" WHERE "isActive" = true AND NOT (x = 0 AND y = 0)
        ORDER BY RANDOM() LIMIT ${roundCount}
      `
      const panoramaIds = (selected as { id: number }[]).map((p) => p.id)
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
          [socket.id, { socketId: socket.id, username: sanitized, ...cosmetics, ready: false, score: 0, hp: 2000, eliminated: false, seatToken, disconnectedAt: null }],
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
  })

  return io
}

// ── Round Management ───────────────────────────────────────────────────────────

/**
 * Record one player's guess and advance the round if that was the last one.
 *
 * Extracted from the `submit_guess` handler because it was previously trapped
 * in a closure over `socket.id`: anything without a socket — a player whose
 * seat is being resolved after a drop, and later a bot — had no way to guess.
 * Validation, the early-resolve trigger and the Guess Stress timer squeeze all
 * live here so there is exactly one code path into a round result.
 */
async function applyGuess(
  room: RoomData,
  code: string,
  player: PlayerState,
  guessedX: unknown,
  guessedY: unknown,
  guessedFloor: unknown,
): Promise<boolean> {
  if (room.status !== 'playing') return false
  if (player.guess || player.eliminated) return false

  if (!isValidCoord(guessedX) || !isValidCoord(guessedY)) return false
  if (
    typeof guessedFloor !== 'number' ||
    !Number.isInteger(guessedFloor) ||
    guessedFloor < 1 ||
    guessedFloor > 5
  ) return false

  player.guess = { x: guessedX, y: guessedY, floor: guessedFloor, submittedAt: Date.now() }

  // A seat inside its reconnect grace still owes a guess, so it must not hold
  // the round open — it simply times out with everyone else.
  const activePlayers = Array.from(room.players.values()).filter(
    (p) => !p.eliminated && p.disconnectedAt === null,
  )
  if (activePlayers.every((p) => p.guess)) {
    clearTimeout(room.guessTimeout)
    await resolveRound(room, code)
  } else if (room.settings.guessStress && room.roundEndsAt) {
    const remaining = room.roundEndsAt - Date.now()
    const reduced = Math.max(1000, remaining * (1 - room.settings.guessStressPercent / 100))
    clearTimeout(room.guessTimeout)
    const newEndsAt = Date.now() + reduced
    room.roundEndsAt = newEndsAt
    room.guessTimeout = setTimeout(() => resolveRound(room, code), reduced)
    io!.to(code).emit('round_timer_updated', { endsAt: newEndsAt })
  }
  return true
}

async function startRound(room: RoomData, code: string) {
  // Bail out if the room is gone or everyone has disconnected — this is what
  // stops the resolveRound→startRound timer chain from looping on a dead room.
  if (!rooms.has(code) || roomIsAbandoned(room)) { destroyRoom(code); return }
  // Safety ceiling so a runaway elimination game can't loop forever.
  if (room.currentRound >= MAX_ROUNDS) { finishGame(room, code); return }

  room.currentRound++
  room.status = 'playing'
  prisma.room.update({ where: { code }, data: { status: 'playing' } }).catch(() => {})

  room.players.forEach((p) => { p.guess = undefined })

  const isEliminationMode = room.settings.gamemode === 'health_loss' || room.settings.gamemode === 'best_score'

  // For elimination modes that ran out of pre-selected panoramas, pick a new random one
  if (room.currentRound > room.panoramaIds.length && isEliminationMode) {
    const extra = await prisma.$queryRaw<{ id: number }[]>`
      SELECT id FROM "Panorama" WHERE "isActive" = true AND NOT (x = 0 AND y = 0) ORDER BY RANDOM() LIMIT 1
    `
    if ((extra as { id: number }[]).length > 0) room.panoramaIds.push((extra as { id: number }[])[0].id)
  }

  const panoramaId = room.panoramaIds[room.currentRound - 1]
  const sharedYaw = Math.random() * Math.PI * 2
  const panorama = await prisma.panorama.findUnique({ where: { id: panoramaId } })
  if (!panorama) {
    io!.to(code).emit('error', 'Nie można załadować panoramy — przerywam rundę')
    room.status = 'lobby'
    return
  }

  if (room.settings.timePerRound > 0) {
    const timeoutMs = room.settings.timePerRound * 1000
    room.roundEndsAt = Date.now() + timeoutMs
    room.guessTimeout = setTimeout(() => resolveRound(room, code), timeoutMs)
  } else {
    room.roundEndsAt = undefined
  }

  io!.to(code).emit('game_started', {
    panorama: { id: panorama.id, panoramaPath: panorama.panoramaPath },
    roundNumber: room.currentRound,
    totalRounds: isEliminationMode ? 0 : room.panoramaIds.length,
    gamemode: room.settings.gamemode,
    restriction: room.settings.restriction,
    timePerRound: room.settings.timePerRound,
    modifiers: room.settings.modifiers,
    roundEndsAt: room.roundEndsAt ?? 0,
    initialYaw: sharedYaw,
  })

  // A bot in the room now takes its turn on a timer.
  scheduleBotGuess(room, code, panorama)
  if (room.currentRound === 1) emitBotTaunt(room, code, 'intro')
}

/**
 * Arm the bot's guess for the round that has just started.
 *
 * It goes through `applyGuess` like everything else, which is the whole reason
 * that function was lifted out of the `submit_guess` closure: validation, the
 * early-resolve trigger and the Guess Stress squeeze all live there, so there
 * is exactly one path into a round result and a bot cannot take a different one.
 *
 * The delay exists so a match does not feel scripted — a bot that answers in
 * 30 ms reads as a rigged demo rather than an opponent.
 */
function scheduleBotGuess(
  room: RoomData,
  code: string,
  panorama: { x: number; y: number; floor: number; validFloors: string },
): void {
  const match = room.botMatch
  if (!match) return

  const seat = Array.from(room.players.values()).find((p) => p.bot)
  if (!seat?.bot) return

  const round = room.currentRound
  if (match.guessTimer) clearTimeout(match.guessTimer)

  match.guessTimer = setTimeout(() => {
    match.guessTimer = undefined

    // The room may have been torn down, or moved on, while the timer was pending.
    const live = rooms.get(code)
    if (!live || live.currentRound !== round || live.status !== 'playing') return

    let validFloors: number[] = []
    try {
      const parsed: unknown = JSON.parse(panorama.validFloors || '[]')
      if (Array.isArray(parsed)) validFloors = parsed.filter((f): f is number => typeof f === 'number')
    } catch {
      /* JSON-as-TEXT column; a malformed value just means "only the true floor" */
    }

    const guess = computeBotGuess({
      bot: seat.bot!,
      matchRef: match.matchRef,
      roundNumber: round,
      correctX: panorama.x,
      correctY: panorama.y,
      correctFloor: panorama.floor,
      validFloors,
      tighterGuess: live.settings.modifiers.includes('tighter_guess'),
    })

    void applyGuess(live, code, seat, guess.x, guess.y, guess.floor)
  }, botThinkDelay(seat.bot, match.matchRef, round))
}

/** Say something in character, if this room has a bot in it. */
function emitBotTaunt(
  room: RoomData,
  code: string,
  bucket: 'intro' | 'roundGood' | 'roundBad' | 'win' | 'loss',
  salt = 0,
): void {
  const match = room.botMatch
  if (!match) return
  const bot = getBot(match.botKey)
  if (!bot) return
  const text = pickTaunt(bot.taunts[bucket], match.matchRef, room.currentRound, salt)
  if (!text) return
  io?.to(code).emit('bot_taunt', { botKey: bot.key, text, round: room.currentRound })
}

async function resolveRound(room: RoomData, code: string) {
  // Tear down instead of resolving if the room is gone or everyone left.
  if (!rooms.has(code) || roomIsAbandoned(room)) { destroyRoom(code); return }
  // Guard: prevent double-resolution from concurrent timer + all-guessed paths
  if (room.status !== 'playing') return
  room.status = 'results'
  if (room.guessTimeout) { clearTimeout(room.guessTimeout); room.guessTimeout = undefined }

  const panorama = await prisma.panorama.findUnique({ where: { id: room.panoramaIds[room.currentRound - 1] } })
  if (!panorama) {
    // Don't leave the room frozen in 'results' with no timer armed — that would
    // strand it in the rooms map forever. Reset to lobby so it can recover (and
    // become eligible for the janitor sweep once empty).
    if (room.resolveTimer) { clearTimeout(room.resolveTimer); room.resolveTimer = undefined }
    room.status = 'lobby'
    room.currentRound = 0
    io!.to(code).emit('error', 'Nie można załadować panoramy — przerywam rundę')
    io!.to(code).emit('room_updated', getRoomState(room))
    return
  }

  const results: PlayerRoundResult[] = []
  const activePlayers = Array.from(room.players.values()).filter((p) => !p.eliminated)

  // HP loss: threshold = 500 * 1.1^(round-1)
  const hpThreshold = Math.round(500 * Math.pow(1.1, room.currentRound - 1))

  const roundScores = new Map<string, number>()

  activePlayers.forEach((player) => {
    let score = 0
    let distance: number | null = null
    let wrongFloor = false

    if (player.guess) {
      const panoValidFloors: number[] = (() => {
        try { return JSON.parse((panorama as typeof panorama & { validFloors?: string }).validFloors ?? '[]') } catch { return [] }
      })()
      const result = calculateRoundScore(
        player.guess.floor, player.guess.x, player.guess.y,
        panorama.floor, panorama.x, panorama.y,
        panoValidFloors.length > 0 ? panoValidFloors : undefined,
      )
      score = result.score
      distance = result.distance === Infinity ? null : Math.round(result.distance)
      wrongFloor = result.wrongFloor
    }

    player.score += score
    roundScores.set(player.username, score)

    // HP loss mode
    if (room.settings.gamemode === 'health_loss' && score < hpThreshold) {
      player.hp = Math.max(0, player.hp - (hpThreshold - score))
      if (player.hp <= 0) {
        player.eliminated = true
        io!.to(code).emit('player_eliminated', player.username)
      }
    }

    results.push({
      username: player.username,
      displayName: player.displayName,
      avatarUrl: player.avatarUrl,
      frameEffect: player.frameEffect,
      title: player.title,
      score, distance, wrongFloor,
      totalScore: player.score, hp: player.hp, eliminated: player.eliminated,
      guessX: player.guess?.x, guessY: player.guess?.y, guessFloor: player.guess?.floor,
    })
  })

  // Best score: eliminate lowest scorer (keeping at least 1 alive)
  if (room.settings.gamemode === 'best_score' && activePlayers.length > 1) {
    const minScore = Math.min(...Array.from(roundScores.values()))
    const losers = activePlayers.filter((p) => (roundScores.get(p.username) ?? 0) === minScore)
    // Only eliminate if it won't kill everyone
    if (losers.length < activePlayers.length) {
      losers.forEach((p) => {
        p.eliminated = true
        io!.to(code).emit('player_eliminated', p.username)
        const r = results.find((r) => r.username === p.username)
        if (r) r.eliminated = true
      })
    }
  }

  // Include already-eliminated players in results list
  room.players.forEach((player) => {
    if (player.eliminated && !results.find((r) => r.username === player.username)) {
      results.push({ username: player.username, displayName: player.displayName, avatarUrl: player.avatarUrl, frameEffect: player.frameEffect, title: player.title, score: 0, distance: null, wrongFloor: false, totalScore: player.score, hp: 0, eliminated: true })
    }
  })

  io!.to(code).emit('round_results', {
    results,
    panorama: { floor: panorama.floor, x: panorama.x, y: panorama.y },
  })
  room.status = 'results'

  // React to how the bot's own round went.
  if (room.botMatch) {
    const botSeat = Array.from(room.players.values()).find((p) => p.bot)
    const botResult = results.find((r) => r.username === botSeat?.username)
    if (botResult) emitBotTaunt(room, code, tauntBucketForScore(botResult.score), 1)
  }

  const stillActive = Array.from(room.players.values()).filter((p) => !p.eliminated)
  const isEliminationMode = room.settings.gamemode === 'health_loss' || room.settings.gamemode === 'best_score'
  const gameOver = stillActive.length <= 1 || (!isEliminationMode && room.currentRound >= room.panoramaIds.length)

  if (gameOver) {
    room.resolveTimer = setTimeout(() => { room.resolveTimer = undefined; finishGame(room, code) }, 8000)
  } else {
    room.resolveTimer = setTimeout(() => { room.resolveTimer = undefined; startRound(room, code) }, 5000)
  }
}

/**
 * Write the result of a match against a roster bot.
 *
 * Everything about the reward here is deliberately NOT the versus payout:
 *
 *  - `versusWins`, `versusWinStreak` and versus quest credit are untouched, so
 *    the human ladder keeps meaning "beat people".
 *  - Currency is flat and capped at BOT_PAID_MATCHES_PER_DAY per UTC day. Past
 *    the cap the rating still moves and the coins stop, which is what keeps
 *    grinding bekier from out-earning the actual game.
 *  - The grant goes through `planGrant`, so it is unboosted by contract — a
 *    stockpile of bot matches opened under a ×2 potion is not a thing.
 *
 * Idempotent on `matchRef`: the unique index is what actually enforces it, so a
 * double finish loses the race rather than re-rating the player.
 */
async function settleBotMatch(room: RoomData, code: string, forced?: MatchResult): Promise<void> {
  const match = room.botMatch
  if (!match || match.settled) return
  match.settled = true

  const bot = getBot(match.botKey)
  if (!bot) return

  const botSeat = Array.from(room.players.values()).find((p) => p.bot?.key === match.botKey)
  const humanSeat = Array.from(room.players.values()).find((p) => !p.bot)
  const playerScore = humanSeat?.score ?? 0
  const botScore = botSeat?.score ?? 0

  const result: MatchResult =
    forced ?? (playerScore > botScore ? 'win' : playerScore < botScore ? 'loss' : 'draw')

  try {
    const user = await prisma.user.findUnique({
      where: { id: match.userId },
      select: {
        id: true, level: true, experience: true,
        botElo: true, botPeakElo: true, botMatchesPlayed: true, botMatchesWon: true,
      },
    })
    if (!user) return

    const elo = applyElo(user.botElo, bot.elo, result, user.botMatchesPlayed)

    // How many of today's bot matches already paid. Same UTC day key as every
    // other daily window in the app.
    const dayStart = new Date(`${utcDayKey()}T00:00:00.000Z`)
    const paidToday = await prisma.botMatch.count({
      where: { userId: user.id, paid: true, createdAt: { gte: dayStart } },
    })
    const payout = botPayout(bot.elo, result, paidToday)
    const paid = payout.coins > 0 || payout.xp > 0

    const grant = planGrant(user.id, { level: user.level, experience: user.experience }, {
      coins: payout.coins,
      xp: payout.xp,
    })

    await prisma.$transaction([
      prisma.botMatch.create({
        data: {
          matchRef: match.matchRef,
          userId: user.id,
          botKey: bot.key,
          botElo: bot.elo,
          roomCode: code,
          rounds: room.currentRound,
          playerScore,
          botScore,
          result,
          eloBefore: elo.before,
          eloAfter: elo.after,
          eloDelta: elo.delta,
          paid,
          coinsEarned: payout.coins,
          xpEarned: payout.xp,
          gamemode: room.settings.gamemode,
          restriction: room.settings.restriction,
          modifiers: JSON.stringify(room.settings.modifiers),
        },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: {
          botElo: elo.after,
          botPeakElo: Math.max(user.botPeakElo, elo.after),
          botMatchesPlayed: { increment: 1 },
          ...(result === 'win' ? { botMatchesWon: { increment: 1 } } : {}),
          botLastPlayedAt: new Date(),
        },
      }),
      ...(grant.ops as never[]),
    ])

    io?.to(code).emit('bot_match:settled', {
      matchRef: match.matchRef,
      botKey: bot.key,
      result,
      eloBefore: elo.before,
      eloAfter: elo.after,
      eloDelta: elo.delta,
      coinsEarned: payout.coins,
      xpEarned: payout.xp,
      paid,
    })
  } catch {
    // A duplicate matchRef means somebody already settled this match — the
    // unique index doing its job. Anything else is a database problem the
    // player cannot act on, and must not take the room down with it.
  }
}

async function finishGame(room: RoomData, code: string) {
  // Only players who are actually here earn the crowd bonus. Counting
  // `room.players.size` paid the bonus for seats whose owner had dropped — and
  // once bots exist it would pay a human for playing against fake opponents.
  const humanCount = Math.max(1, connectedPlayerCount(room))
  const crowdMultiplier = xpMultiplierForPlayers(humanCount)
  const xpMult = crowdMultiplier * (1 + calcXpBoost(room.settings.modifiers))
  const coinsMult = 1 + calcCoinsBoost(room.settings.modifiers)
  const sorted = Array.from(room.players.values()).sort((a, b) => b.score - a.score)

  const final: PlayerFinalResult[] = sorted.map((p, i) => {
    const baseCoins = coinsFromScore(p.score)
    const coinsEarned = Math.round(baseCoins * coinsMult)
    const xpEarned = Math.round(xpFromCoins(baseCoins) * xpMult)
    const gemsEarned = gemsFromScore(p.score, room.settings)
    return { username: p.username, displayName: p.displayName, avatarUrl: p.avatarUrl ?? null, frameEffect: p.frameEffect ?? null, totalScore: p.score, coinsEarned, gemsEarned, xpEarned, rank: i + 1, xpFromBoost: 0, coinsFromBoost: 0, crowdMultiplier }
  })

  const byUsername = new Map(final.map((entry) => [entry.username, entry]))

  /* A bot match settles through its own path and pays nothing here.
     Routing it through the versus payout would credit `versusWins`, feed versus
     quest progress and pay a full match's coins for beating a machine — three
     separate ways for the ladder to inflate the things it is supposed to leave
     alone. The podium is still emitted, so the player sees the scores. */
  if (room.botMatch) {
    for (const entry of final) {
      entry.coinsEarned = 0
      entry.gemsEarned = 0
      entry.xpEarned = 0
    }
    await settleBotMatch(room, code)
    io!.to(code).emit('game_finished', final)
    room.players.forEach((p) => {
      p.ready = Boolean(p.bot)
      p.score = 0
      p.hp = 2000
      p.eliminated = false
      p.guess = undefined
    })
    room.currentRound = 0
    room.status = 'lobby'
    return
  }

  // Award economy to authenticated users — parallel to avoid N sequential DB round-trips
  const awards = Promise.allSettled(final.map(async (entry) => {
    const user = await prisma.user.findUnique({
      where: { username: entry.username },
      select: {
        id: true, level: true, experience: true,
        xpBoostActiveUntil: true, xpBoostMultiplier: true,
        coinsBoostActiveUntil: true, coinsBoostMultiplier: true,
        ...STREAK_SELECT,
      },
    })
    if (!user) return

    const now = new Date()
    const xpBoostFactor = (user.xpBoostActiveUntil && user.xpBoostActiveUntil > now)
      ? user.xpBoostMultiplier : 1.0
    const coinsBoostFactor = (user.coinsBoostActiveUntil && user.coinsBoostActiveUntil > now)
      ? user.coinsBoostMultiplier : 1.0

    const finalXpEarned = Math.round(entry.xpEarned * xpBoostFactor)
    const finalCoinsEarned = Math.round(entry.coinsEarned * coinsBoostFactor)

    // Report what the player is actually credited, and how much of it came
    // from their boost item. The podium used to be emitted before this ran, so
    // it showed the unboosted figure while the database wrote the boosted one.
    const wire = byUsername.get(entry.username)
    if (wire) {
      wire.xpFromBoost = finalXpEarned - wire.xpEarned
      wire.coinsFromBoost = finalCoinsEarned - wire.coinsEarned
      wire.xpEarned = finalXpEarned
      wire.coinsEarned = finalCoinsEarned
    }

    const { newLevel, newXP } = handleLevelUp(user.level, user.experience, finalXpEarned)

    // Same window materialization the solo route needs: quest progress only
    // ever updates rows that already exist, so a player who has never opened
    // the season-pass page would earn nothing from a versus match either.
    await ensureQuestWindows(user.id, now)

    // A versus match counts as activity for the daily streak.
    const streakPlan = planStreakTouch(user.id, user, 'versus', now)

    const questUpdates = await buildQuestProgressUpdates(user.id, {
      sessionScore: entry.totalScore,
      newLevel,
      xpEarned: finalXpEarned,
      coinsEarned: finalCoinsEarned,
      gemsEarned: entry.gemsEarned,
      isVersus: true,
      won: entry.rank === 1,
      modifierCount: room.settings.modifiers.length,
    }, now)

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          coins: { increment: finalCoinsEarned },
          gems: { increment: entry.gemsEarned },
          experience: newXP,
          level: newLevel,
          gamesPlayed: { increment: 1 },
          totalScore: { increment: entry.totalScore },
          ...(entry.rank === 1 ? { wins: { increment: 1 }, versusWins: { increment: 1 } } : {}),
          dailyStreak: streakPlan.streak,
          streakLastDay: utcDayKey(now),
          streakBest: Math.max(user.streakBest, streakPlan.streak),
        },
      }),
      prisma.streakDay.createMany({
        data: [{ userId: user.id, day: utcDayKey(now), source: 'versus' }],
        skipDuplicates: true,
      }),
      ...questUpdates,
    ])
  }))

  // Emit AFTER the awards so the podium shows the numbers that were actually
  // credited. Bounded, because a slow or stuck database must never leave the
  // players staring at nothing — on timeout the podium simply shows the
  // unboosted base, which is what it always used to show.
  await Promise.race([awards, new Promise((resolve) => setTimeout(resolve, 1500))])
  io!.to(code).emit('game_finished', final)
  await awards

  /* Reset room to lobby for play-again — players can start another game without
     re-joining. A bot stays ready for the same reason it never gets unreadied
     anywhere else: it has no socket to ready itself with. Bot matches return
     early above and never reach this, but keeping the rule in one shape means a
     later change to that branch cannot quietly freeze a lobby. */
  room.players.forEach((p) => {
    p.ready = Boolean(p.bot)
    p.score = 0
    p.hp = 2000
    p.eliminated = false
    p.guess = undefined
  })
  room.currentRound = 0
  room.status = 'lobby'

  try {
    const repicked = await prisma.$queryRaw<{ id: number }[]>`
      SELECT id FROM "Panorama" WHERE "isActive" = true AND NOT (x = 0 AND y = 0) ORDER BY RANDOM() LIMIT ${room.settings.rounds}
    `
    room.panoramaIds = (repicked as { id: number }[]).map((p) => p.id)
  } catch {}

  prisma.room.update({ where: { code }, data: { status: 'waiting', currentPlayers: room.players.size } }).catch(() => {})
  io!.to(code).emit('room_updated', getRoomState(room))
}

// ── Player Cleanup ─────────────────────────────────────────────────────────────

/** How long a dropped player keeps their seat before it is given up. */
const SEAT_GRACE_MS = 45_000

const seatGraceTimers = new Map<string, ReturnType<typeof setTimeout>>()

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
function holdSeat(socketId: string, code: string | null) {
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

function cleanupPlayer(socketId: string, code: string | null) {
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
