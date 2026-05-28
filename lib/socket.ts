import type { Server as HTTPServer } from 'http'
import { randomBytes } from 'crypto'
import { Server as SocketIOServer } from 'socket.io'
import { prisma } from './prisma'
import { calculateRoundScore, coinsFromScore, xpFromCoins } from './scoreUtils'
import { handleLevelUp } from './levelUtils'
import { buildQuestProgressUpdates } from './questProgress'
import { ROUNDS_PER_GAME } from './constants'
import { calcXpBoost, calcCoinsBoost, calcGemsBoostFromRestriction, calcGemsBoostFromTime, MODIFIERS, type ModifierKey } from './gameSettings'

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

interface ServerToClientEvents {
  room_updated: (room: RoomState) => void
  game_started: (data: {
    panorama: { id: number; panoramaPath: string }
    roundNumber: number
    totalRounds: number
    gamemode: string
    restriction: string
    timePerRound: number
    modifiers: ModifierKey[]
    roundEndsAt: number
    initialYaw: number
  }) => void
  round_timer_updated: (data: { endsAt: number }) => void
  round_results: (data: { results: PlayerRoundResult[]; panorama: { floor: number; x: number; y: number } }) => void
  game_finished: (results: PlayerFinalResult[]) => void
  chat_message: (msg: { username: string; text: string; timestamp: number }) => void
  error: (msg: string) => void
  kicked: () => void
  you_were_muted: () => void
  player_muted: (username: string) => void
  player_eliminated: (username: string) => void
  lobby_countdown: (data: { endsAt: number }) => void
  lobby_countdown_cancelled: () => void
  settings_suggestion: (data: { fromUsername: string; settings: Partial<Pick<RoomSettings, 'gamemode' | 'rounds' | 'timePerRound' | 'modifiers'>> }) => void
  'quickMatch:queueCount': (count: number) => void
  'quickMatch:found': (data: { roomCode: string }) => void
}

interface ClientToServerEvents {
  create_room: (
    data: {
      username: string
      name?: string
      maxPlayers?: number
      isPrivate?: boolean
      gamemode?: string
      rounds?: number
      timePerRound?: number
      modifiers?: string[]
    },
    cb: (roomCode: string) => void
  ) => void
  join_room: (data: { roomCode: string; username: string }, cb: (ok: boolean, error?: string) => void) => void
  set_ready: (ready: boolean) => void
  submit_guess: (data: { guessedX: number; guessedY: number; guessedFloor: number }) => void
  send_chat: (text: string) => void
  leave_room: () => void
  kick_player: (targetUsername: string) => void
  mute_player: (targetUsername: string) => void
  change_settings: (data: Partial<Omit<RoomSettings, 'modifiers'>> & { modifiers?: ModifierKey[] }) => void
  suggest_settings: (data: { gamemode?: string; rounds?: number; timePerRound?: number; modifiers?: string[] }) => void
  'quickMatch:join': (data: { username: string }) => void
  'quickMatch:cancel': () => void
}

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
}

interface RoomSettings {
  gamemode: 'standard' | 'health_loss' | 'best_score'
  restriction: 'none' | 'no_zoom' | 'no_move' | 'no_move_no_zoom'
  maxPlayers: number
  rounds: number
  timePerRound: number
  modifiers: ModifierKey[]
  guessStress: boolean
  guessStressPercent: number
}

interface RoomData {
  code: string
  hostSocketId: string
  mutedUsernames: Set<string>
  players: Map<string, PlayerState>
  status: 'lobby' | 'playing' | 'results'
  currentRound: number
  panoramaIds: number[]
  settings: RoomSettings
  guessTimeout?: ReturnType<typeof setTimeout>
  countdownTimer?: ReturnType<typeof setTimeout>
  resolveTimer?: ReturnType<typeof setTimeout>
  countdownEndsAt?: number
  roundEndsAt?: number
}

interface RoomState {
  code: string
  hostUsername: string
  players: Omit<PlayerState, 'guess'>[]
  status: 'lobby' | 'playing' | 'results'
  currentRound: number
  totalRounds: number
  settings: RoomSettings
  countdownEndsAt?: number
}

interface PlayerRoundResult {
  username: string
  displayName: string
  avatarUrl?: string | null
  frameEffect?: string | null
  title?: string | null
  score: number
  distance: number | null
  wrongFloor: boolean
  totalScore: number
  hp: number
  eliminated: boolean
  guessX?: number
  guessY?: number
  guessFloor?: number
}

interface PlayerFinalResult {
  username: string
  displayName: string
  avatarUrl?: string | null
  frameEffect?: string | null
  totalScore: number
  coinsEarned: number
  gemsEarned: number
  xpEarned: number
  rank: number
}

// ── Global State ───────────────────────────────────────────────────────────────

const rooms = new Map<string, RoomData>()
const quickMatchQueue = new Map<string, { socketId: string; username: string }>()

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

// Fully tear a room down: clear every pending timer and drop the map entry so
// the RoomData (players Map, mutedUsernames Set, panoramaIds array) is GC-able.
function destroyRoom(code: string): void {
  const room = rooms.get(code)
  if (!room) return
  if (room.countdownTimer) clearTimeout(room.countdownTimer)
  if (room.guessTimeout) clearTimeout(room.guessTimeout)
  if (room.resolveTimer) clearTimeout(room.resolveTimer)
  rooms.delete(code)
  prisma.room.deleteMany({ where: { code } }).catch(() => {})
}

// ── Utilities ──────────────────────────────────────────────────────────────────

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
    players: Array.from(room.players.values()).map(({ guess, ...p }) => p),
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
      if (connectedPlayerCount(room) === 0) destroyRoom(code)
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

      rooms.set(code, {
        code,
        hostSocketId: socket.id,
        mutedUsernames: new Set(),
        players: new Map([[
          socket.id,
          { socketId: socket.id, username: hostUsername, ...hostCosmetics, ready: false, score: 0, hp: 2000, eliminated: false },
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
      if (room.players.size >= room.settings.maxPlayers) return cb(false, 'Pokój pełny')

      const joinUsername = sanitizeUsername(data.username)
      const joinDbUser = await prisma.user.findUnique({ where: { username: joinUsername }, select: { isBanned: true } })
      if (!joinDbUser || joinDbUser.isBanned) return cb(false, 'Konto zablokowane lub nieznane')

      const joinCosmetics = await getUserCosmetics(joinUsername)
      room.players.set(socket.id, {
        socketId: socket.id,
        username: joinUsername,
        ...joinCosmetics,
        ready: false,
        score: 0,
        hp: 2000,
        eliminated: false,
      })

      socket.data.roomCode = data.roomCode
      socket.join(data.roomCode)

      try {
        await prisma.room.update({ where: { code: data.roomCode }, data: { currentPlayers: room.players.size } })
      } catch {}

      cb(true)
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
      if (!room || room.status !== 'playing') return
      const player = room.players.get(socket.id)
      if (!player || player.guess || player.eliminated) return

      if (!isValidCoord(guessedX) || !isValidCoord(guessedY)) return
      if (typeof guessedFloor !== 'number' || !Number.isInteger(guessedFloor) || guessedFloor < 1 || guessedFloor > 5) return

      player.guess = { x: guessedX, y: guessedY, floor: guessedFloor, submittedAt: Date.now() }

      const activePlayers = Array.from(room.players.values()).filter((p) => !p.eliminated)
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
      const [targetSocketId] = targetEntry
      const targetSocket = io!.sockets.sockets.get(targetSocketId)

      if (targetSocket) {
        targetSocket.emit('kicked')
        targetSocket.leave(code)
        targetSocket.data.roomCode = undefined
      }
      room.players.delete(targetSocketId)

      if (room.players.size === 0) {
        rooms.delete(code)
        prisma.room.deleteMany({ where: { code } }).catch(() => {})
      } else {
        prisma.room.update({ where: { code }, data: { currentPlayers: room.players.size } }).catch(() => {})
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

      const settingsData = data as typeof data & { restriction?: unknown; guessStress?: unknown; guessStressPercent?: unknown }
      if (data.gamemode) room.settings.gamemode = sanitizeGamemode(data.gamemode)
      if (settingsData.restriction) room.settings.restriction = sanitizeRestriction(settingsData.restriction)
      if (data.maxPlayers) room.settings.maxPlayers = Math.min(Math.max(2, data.maxPlayers), 16)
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

      // Reset ready states when host changes settings
      room.players.forEach((p) => { p.ready = false })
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

      if (quickMatchQueue.size >= 2) {
        const entries = Array.from(quickMatchQueue.entries())
        const [[id1, p1], [id2, p2]] = entries.slice(0, 2) as [[string, { socketId: string; username: string }], [string, { socketId: string; username: string }]]
        quickMatchQueue.delete(id1)
        quickMatchQueue.delete(id2)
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

        rooms.set(code, {
          code,
          hostSocketId: id1,
          mutedUsernames: new Set(),
          players: new Map([
            [id1, { socketId: id1, username: p1.username, ...c1, ready: false, score: 0, hp: 2000, eliminated: false }],
            [id2, { socketId: id2, username: p2.username, ...c2, ready: false, score: 0, hp: 2000, eliminated: false }],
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

        s1?.emit('quickMatch:found', { roomCode: code })
        s2?.emit('quickMatch:found', { roomCode: code })
        io!.to(code).emit('room_updated', getRoomState(rooms.get(code)!))
      }
    })

    socket.on('quickMatch:cancel', () => {
      quickMatchQueue.delete(socket.id)
      socket.leave('quickMatchQueue')
      io!.to('quickMatchQueue').emit('quickMatch:queueCount', quickMatchQueue.size)
    })

    // ── Leave / Disconnect ────────────────────────────────────────────────────

    socket.on('leave_room', () => {
      const code = socket.data.roomCode
      cleanupPlayer(socket.id, code ?? null)
      socket.leave(code ?? '')
      socket.data.roomCode = undefined
    })

    socket.on('disconnect', () => {
      if (quickMatchQueue.delete(socket.id)) {
        io!.to('quickMatchQueue').emit('quickMatch:queueCount', quickMatchQueue.size)
      }
      cleanupPlayer(socket.id, socket.data.roomCode ?? null)
    })
  })

  return io
}

// ── Round Management ───────────────────────────────────────────────────────────

async function startRound(room: RoomData, code: string) {
  // Bail out if the room is gone or everyone has disconnected — this is what
  // stops the resolveRound→startRound timer chain from looping on a dead room.
  if (!rooms.has(code) || connectedPlayerCount(room) === 0) { destroyRoom(code); return }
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
}

async function resolveRound(room: RoomData, code: string) {
  // Tear down instead of resolving if the room is gone or everyone left.
  if (!rooms.has(code) || connectedPlayerCount(room) === 0) { destroyRoom(code); return }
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

  const stillActive = Array.from(room.players.values()).filter((p) => !p.eliminated)
  const isEliminationMode = room.settings.gamemode === 'health_loss' || room.settings.gamemode === 'best_score'
  const gameOver = stillActive.length <= 1 || (!isEliminationMode && room.currentRound >= room.panoramaIds.length)

  if (gameOver) {
    room.resolveTimer = setTimeout(() => { room.resolveTimer = undefined; finishGame(room, code) }, 8000)
  } else {
    room.resolveTimer = setTimeout(() => { room.resolveTimer = undefined; startRound(room, code) }, 5000)
  }
}

async function finishGame(room: RoomData, code: string) {
  const playerCount = room.players.size
  const xpMult = xpMultiplierForPlayers(playerCount) * (1 + calcXpBoost(room.settings.modifiers))
  const coinsMult = 1 + calcCoinsBoost(room.settings.modifiers)
  const sorted = Array.from(room.players.values()).sort((a, b) => b.score - a.score)

  const final: PlayerFinalResult[] = sorted.map((p, i) => {
    const baseCoins = coinsFromScore(p.score)
    const coinsEarned = Math.round(baseCoins * coinsMult)
    const xpEarned = Math.round(xpFromCoins(baseCoins) * xpMult)
    const gemsEarned = gemsFromScore(p.score, room.settings)
    return { username: p.username, displayName: p.displayName, avatarUrl: p.avatarUrl ?? null, frameEffect: p.frameEffect ?? null, totalScore: p.score, coinsEarned, gemsEarned, xpEarned, rank: i + 1 }
  })

  io!.to(code).emit('game_finished', final)

  // Award economy to authenticated users — parallel to avoid N sequential DB round-trips
  await Promise.allSettled(final.map(async (entry) => {
    const user = await prisma.user.findUnique({
      where: { username: entry.username },
      select: {
        id: true, level: true, experience: true,
        xpBoostActiveUntil: true, xpBoostMultiplier: true,
        coinsBoostActiveUntil: true, coinsBoostMultiplier: true,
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

    const { newLevel, newXP } = handleLevelUp(user.level, user.experience, finalXpEarned)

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
        },
      }),
      ...questUpdates,
    ])
  }))

  // Reset room to lobby for play-again — players can start another game without re-joining
  room.players.forEach((p) => {
    p.ready = false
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

function cleanupPlayer(socketId: string, code: string | null) {
  if (!code) return
  const room = rooms.get(code)
  if (!room) return

  room.players.delete(socketId)

  if (room.players.size === 0) {
    destroyRoom(code)
  } else {
    if (room.hostSocketId === socketId) {
      room.hostSocketId = room.players.keys().next().value ?? socketId
    }
    if (room.status === 'playing') {
      const active = Array.from(room.players.values()).filter((p) => !p.eliminated)
      if (active.length <= 1) {
        if (room.guessTimeout) { clearTimeout(room.guessTimeout); room.guessTimeout = undefined }
        resolveRound(room, code)
        return
      }
    }
    prisma.room.update({ where: { code }, data: { currentPlayers: room.players.size } }).catch(() => {})
    io?.to(code).emit('room_updated', getRoomState(room))
  }
}
