import type { Server as HTTPServer } from 'http'
import type { Socket as NetSocket } from 'net'
import type { NextApiResponse } from 'next'
import { randomBytes } from 'crypto'
import { Server as SocketIOServer } from 'socket.io'
import { prisma } from './prisma'
import { calculateRoundScore, coinsFromScore, xpFromCoins } from './scoreUtils'
import { handleLevelUp } from './levelUtils'
import { ROUNDS_PER_GAME } from './constants'

interface ServerToClientEvents {
  room_updated: (room: RoomState) => void
  game_started: (data: { panorama: { id: number; panoramaPath: string }; roundNumber: number; totalRounds: number }) => void
  round_results: (results: PlayerRoundResult[]) => void
  game_finished: (results: PlayerFinalResult[]) => void
  chat_message: (msg: { username: string; text: string; timestamp: number }) => void
  error: (msg: string) => void
  kicked: () => void
  player_muted: (username: string) => void
}

interface ClientToServerEvents {
  create_room: (data: { username: string; name?: string; maxPlayers?: number; isPrivate?: boolean; gamemode?: string; rounds?: number; timePerRound?: number }, cb: (roomCode: string) => void) => void
  join_room: (data: { roomCode: string; username: string }, cb: (ok: boolean, error?: string) => void) => void
  set_ready: (ready: boolean) => void
  submit_guess: (data: { guessedX: number; guessedY: number; guessedFloor: number }) => void
  send_chat: (text: string) => void
  leave_room: () => void
  kick_player: (targetUsername: string) => void
  mute_player: (targetUsername: string) => void
}

interface PlayerState {
  socketId: string
  userId?: number
  username: string
  ready: boolean
  guess?: { x: number; y: number; floor: number; submittedAt: number }
  score: number
}

interface RoomState {
  code: string
  hostUsername: string
  players: Omit<PlayerState, 'guess'>[]
  status: 'lobby' | 'playing' | 'results'
  currentRound: number
  totalRounds: number
}

interface PlayerRoundResult {
  username: string
  score: number
  distance: number | null
  wrongFloor: boolean
  totalScore: number
}

interface PlayerFinalResult {
  username: string
  totalScore: number
  coinsEarned: number
}

const rooms = new Map<string, {
  code: string
  hostSocketId: string
  mutedUsernames: Set<string>
  players: Map<string, PlayerState>
  status: 'lobby' | 'playing' | 'results'
  currentRound: number
  panoramaIds: number[]
  guessTimeout?: ReturnType<typeof setTimeout>
}>()

function generateRoomCode(): string {
  return randomBytes(3).toString('hex').toUpperCase()
}

// Strip characters that could cause XSS or spoofing, and clamp length
function sanitizeUsername(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[<>"'&]/g, '')
    .trim()
    .slice(0, 32) || 'Gracz'
}

// Validate that a guess coordinate is a finite number within map bounds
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

function getRoomState(room: NonNullable<ReturnType<typeof rooms.get>>): RoomState {
  const hostPlayer = room.players.get(room.hostSocketId)
  return {
    code: room.code,
    hostUsername: hostPlayer?.username ?? '',
    players: Array.from(room.players.values()).map(({ guess, ...p }) => p),
    status: room.status,
    currentRound: room.currentRound,
    totalRounds: room.panoramaIds.length,
  }
}

let io: SocketIOServer | null = null

export function getSocketIO(server?: HTTPServer): SocketIOServer | null {
  if (!server) return io
  if (!io) {
    io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(server, {
      path: '/api/socket',
      cors: { origin: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000', methods: ['GET', 'POST'] },
      pingTimeout: 60000,
      pingInterval: 25000,
    })

    io.on('connection', (socket) => {
      let currentRoomCode: string | null = null

      socket.on('create_room', async (data, cb) => {
        const totalRounds = Math.min(Math.max(1, data.rounds ?? ROUNDS_PER_GAME), 20)
        const panoramas = await prisma.panorama.findMany({ where: { isActive: true } })
        const selected = fisherYates(panoramas).slice(0, totalRounds)
        const code = generateRoomCode()

        rooms.set(code, {
          code,
          hostSocketId: socket.id,
          mutedUsernames: new Set(),
          players: new Map([[socket.id, { socketId: socket.id, username: sanitizeUsername(data.username), ready: false, score: 0 }]]),
          status: 'lobby',
          currentRound: 0,
          panoramaIds: selected.map((p) => p.id),
        })

        // Persist room to DB for room browser
        try {
          await prisma.room.create({
            data: {
              code,
              name: data.name ?? `Pokój ${data.username}`,
              hostId: 0, // anonymous/socket-only
              maxPlayers: data.maxPlayers ?? 4,
              currentPlayers: 1,
              isPrivate: data.isPrivate ?? false,
              status: 'waiting',
              gamemode: data.gamemode ?? 'standard',
              rounds: totalRounds,
              timePerRound: data.timePerRound ?? 60,
            },
          })
        } catch {}

        currentRoomCode = code
        socket.join(code)
        cb(code)
        io!.to(code).emit('room_updated', getRoomState(rooms.get(code)!))
      })

      socket.on('join_room', async (data, cb) => {
        const room = rooms.get(data.roomCode)
        if (!room) return cb(false, 'Pokój nie istnieje')
        if (room.status !== 'lobby') return cb(false, 'Gra już trwa')
        if (room.players.size >= 10) return cb(false, 'Pokój pełny')

        room.players.set(socket.id, { socketId: socket.id, username: sanitizeUsername(data.username), ready: false, score: 0 })
        currentRoomCode = data.roomCode
        socket.join(data.roomCode)
        // Update DB player count
        try { await prisma.room.update({ where: { code: data.roomCode }, data: { currentPlayers: room.players.size } }) } catch {}
        cb(true)
        io!.to(data.roomCode).emit('room_updated', getRoomState(room))
      })

      socket.on('set_ready', (ready) => {
        if (!currentRoomCode) return
        const room = rooms.get(currentRoomCode)
        if (!room || room.status !== 'lobby') return
        const player = room.players.get(socket.id)
        if (!player) return

        player.ready = ready
        io!.to(currentRoomCode).emit('room_updated', getRoomState(room))

        // Start game if all players (≥2) are ready
        const players = Array.from(room.players.values())
        if (players.length >= 2 && players.every((p) => p.ready)) {
          startRound(room, currentRoomCode)
        }
      })

      socket.on('submit_guess', async ({ guessedX, guessedY, guessedFloor }) => {
        if (!currentRoomCode) return
        const room = rooms.get(currentRoomCode)
        if (!room || room.status !== 'playing') return
        const player = room.players.get(socket.id)
        if (!player || player.guess) return

        // Server-side bounds: coordinates are natural image pixels (0–5000), floor is 1–5
        if (!isValidCoord(guessedX) || !isValidCoord(guessedY)) return
        if (typeof guessedFloor !== 'number' || !Number.isInteger(guessedFloor) || guessedFloor < 1 || guessedFloor > 5) return

        player.guess = { x: guessedX, y: guessedY, floor: guessedFloor, submittedAt: Date.now() }

        // Check if all players have guessed
        const allGuessed = Array.from(room.players.values()).every((p) => p.guess)
        if (allGuessed) {
          clearTimeout(room.guessTimeout)
          await resolveRound(room, currentRoomCode)
        }
      })

      socket.on('send_chat', (text) => {
        if (!currentRoomCode) return
        const room = rooms.get(currentRoomCode)
        const player = room?.players.get(socket.id)
        if (!player) return
        // Block muted players
        if (room!.mutedUsernames.has(player.username)) return
        const safe = text.trim().slice(0, 200)
        if (!safe) return
        io!.to(currentRoomCode).emit('chat_message', { username: player.username, text: safe, timestamp: Date.now() })
      })

      socket.on('kick_player', (targetUsername) => {
        if (!currentRoomCode) return
        const room = rooms.get(currentRoomCode)
        if (!room) return
        // Only host can kick
        if (room.hostSocketId !== socket.id) return
        const targetEntry = Array.from(room.players.entries()).find(([, p]) => p.username === targetUsername)
        if (!targetEntry) return
        const [targetSocketId] = targetEntry
        const targetSocket = io!.sockets.sockets.get(targetSocketId)
        if (targetSocket) {
          targetSocket.emit('kicked')
          targetSocket.leave(currentRoomCode)
        }
        room.players.delete(targetSocketId)
        if (room.players.size === 0) {
          rooms.delete(currentRoomCode)
          prisma.room.deleteMany({ where: { code: currentRoomCode } }).catch(() => {})
        } else {
          prisma.room.update({ where: { code: currentRoomCode }, data: { currentPlayers: room.players.size } }).catch(() => {})
          io!.to(currentRoomCode).emit('room_updated', getRoomState(room))
        }
      })

      socket.on('mute_player', (targetUsername) => {
        if (!currentRoomCode) return
        const room = rooms.get(currentRoomCode)
        if (!room) return
        // Only host or moderator can mute — host check is sufficient here
        if (room.hostSocketId !== socket.id) return
        room.mutedUsernames.add(targetUsername)
        io!.to(currentRoomCode).emit('player_muted', targetUsername)
      })

      socket.on('leave_room', () => cleanupPlayer(socket.id, currentRoomCode))
      socket.on('disconnect', () => cleanupPlayer(socket.id, currentRoomCode))
    })
  }
  return io
}

function startRound(room: NonNullable<ReturnType<typeof rooms.get>>, code: string) {
  room.currentRound++
  room.status = 'playing'
  prisma.room.update({ where: { code }, data: { status: 'playing' } }).catch(() => {})

  // Reset guesses
  room.players.forEach((p) => { p.guess = undefined })

  const panoramaId = room.panoramaIds[room.currentRound - 1]
  prisma.panorama.findUnique({ where: { id: panoramaId } }).then((panorama) => {
    if (!panorama) return
    io!.to(code).emit('game_started', {
      panorama: { id: panorama.id, panoramaPath: panorama.panoramaPath },
      roundNumber: room.currentRound,
      totalRounds: room.panoramaIds.length,
    })
  })

  // 60s timeout
  room.guessTimeout = setTimeout(() => resolveRound(room, code), 60_000)
}

async function resolveRound(room: NonNullable<ReturnType<typeof rooms.get>>, code: string) {
  const panorama = await prisma.panorama.findUnique({ where: { id: room.panoramaIds[room.currentRound - 1] } })
  if (!panorama) return

  const results: PlayerRoundResult[] = []
  room.players.forEach((player) => {
    if (player.guess) {
      const { score, distance, wrongFloor } = calculateRoundScore(
        player.guess.floor, player.guess.x, player.guess.y,
        panorama.floor, panorama.x, panorama.y,
      )
      player.score += score
      results.push({ username: player.username, score, distance: distance === Infinity ? null : Math.round(distance), wrongFloor, totalScore: player.score })
    } else {
      results.push({ username: player.username, score: 0, distance: null, wrongFloor: false, totalScore: player.score })
    }
  })

  io!.to(code).emit('round_results', results)
  room.status = 'results'

  if (room.currentRound >= room.panoramaIds.length) {
    // Game over
    const final: PlayerFinalResult[] = Array.from(room.players.values()).map((p) => ({
      username: p.username,
      totalScore: p.score,
      coinsEarned: coinsFromScore(p.score),
    }))
    io!.to(code).emit('game_finished', final)
    prisma.room.update({ where: { code }, data: { status: 'finished' } }).catch(() => {})
    setTimeout(() => {
      rooms.delete(code)
      prisma.room.deleteMany({ where: { code, status: 'finished' } }).catch(() => {})
    }, 60_000)
  } else {
    // Next round after 5s
    setTimeout(() => startRound(room, code), 5000)
  }
}

function cleanupPlayer(socketId: string, code: string | null) {
  if (!code) return
  const room = rooms.get(code)
  if (!room) return
  room.players.delete(socketId)
  if (room.players.size === 0) {
    rooms.delete(code)
    prisma.room.deleteMany({ where: { code } }).catch(() => {})
  } else {
    // Transfer host if the host left
    if (room.hostSocketId === socketId) {
      room.hostSocketId = room.players.keys().next().value ?? socketId
    }
    prisma.room.update({ where: { code }, data: { currentPlayers: room.players.size } }).catch(() => {})
    io?.to(code).emit('room_updated', getRoomState(room))
  }
}
