import type { Server as HTTPServer } from 'http'
import { Server as SocketIOServer } from 'socket.io'
import { prisma } from './prisma'
import type { ClientToServerEvents, ServerToClientEvents } from './versusTypes'
import type { SocketData } from './socket/types'
import { io, setIO, type VersusServerSocket } from './socket/io'
import { rooms, quickMatchQueue, roomIsAbandoned, destroyRoom } from './socket/roomState'
import { registerRoomLifecycleHandlers } from './socket/roomLifecycleHandlers'
import { registerLobbySettingsHandlers } from './socket/lobbySettingsHandlers'
import { registerGameplayHandlers } from './socket/gameplayHandlers'
import { registerMatchmakingHandlers } from './socket/matchmakingHandlers'
import { authenticateSocket } from './socket/auth'

// ── Socket.IO ─────────────────────────────────────────────────────────────────

export function getSocketIO(server?: HTTPServer): VersusServerSocket | null {
  if (!server) return io
  if (io) return io

  setIO(new SocketIOServer<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(server, {
    path: '/api/socket',
    cors: {
      origin: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
      methods: ['GET', 'POST'],
    },
    pingTimeout: 20000,
    pingInterval: 25000,
    // Every legitimate message (a guess, a 200-char chat line, settings) is a
    // few hundred bytes. The 1 MB default only gives an unauthenticated client
    // room to make the single 256 MB-heap process buffer large frames.
    maxHttpBufferSize: 64 * 1024,
  }))

  // Every connection must carry a valid NextAuth session. See socket/auth.ts:
  // without this, payouts went to whatever username the client typed.
  io!.use(authenticateSocket)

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

  io!.on('connection', (socket) => {
    registerRoomLifecycleHandlers(socket)
    registerLobbySettingsHandlers(socket)
    registerGameplayHandlers(socket)
    registerMatchmakingHandlers(socket)
  })

  return io
}
