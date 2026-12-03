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

/*
 * Versus multiplayer over Socket.IO: the map of lib/socket/.
 *
 * server.ts calls getSocketIO(httpServer) once at boot. Everything lives in
 * memory in this one process (`rooms` and `quickMatchQueue` in roomState.ts);
 * the `Room` table only mirrors rooms for the lobby list, and its stale rows
 * are cleared on boot. That is one reason the app needs the custom server and
 * cannot run serverless.
 *
 * Identity: socket/auth.ts runs as `io.use()` middleware and reads the NextAuth
 * session cookie sent with the handshake, then stores userId/username on
 * `socket.data`. Handlers must take identity from `socket.data`, never from a
 * field in the event payload.
 *
 * Client -> server events, by file:
 *   roomLifecycleHandlers  create_room, join_room, rejoin_room, kick_player,
 *                          leave_room, disconnect
 *   lobbySettingsHandlers  set_ready, change_settings, suggest_settings,
 *                          mute_player
 *   gameplayHandlers       submit_guess, send_chat
 *   matchmakingHandlers    quickMatch:join, quickMatch:cancel, bot_match:start
 * The full typed contract (including server -> client events such as
 * room_updated, round_results, game_finished) is in lib/versusTypes.ts.
 *
 * Room lifecycle: status 'lobby' -> 'playing' -> 'results'.
 *   lobby    players join and toggle ready; when everyone is ready a short
 *            lobby_countdown runs (cancelled if anyone un-readies).
 *   playing  roundLifecycle.startRound picks panoramas (panoramaPool.ts),
 *            starts the timer, applyGuess records guesses, resolveRound scores
 *            and emits round_results, then the next round starts.
 *   results  matchFinish.finishGame (or settleBotMatch for bot games) writes
 *            match history, ELO, coins and XP by user id, then emits
 *            game_finished.
 *
 * Reconnects: on join the server sends a `seat_token`. If the socket drops,
 * playerCleanup.holdSeat keeps the seat for SEAT_GRACE_MS (45 s) and the
 * client can reclaim it with `rejoin_room` + the token; after that the player
 * is removed (or forfeits, in a running game).
 *
 * roomView.ts builds the public projection sent in room_updated, so hidden
 * per-player data (guesses before the reveal, seat tokens) never leaves the
 * server.
 */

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
