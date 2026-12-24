import type { Server as HTTPServer } from 'http'
import { Server as SocketIOServer } from 'socket.io'
import { prisma } from './prisma'
import type { ClientToServerEvents, ServerToClientEvents } from './versusTypes'
import type { SocketData } from './socket/types'
import { io, setIO, type VersusServerSocket, type VersusSocket } from './socket/io'
import {
  rooms,
  quickMatchQueue,
  roomIsAbandoned,
  destroyRoom,
  clearQuickMatchTimer,
  serverState,
  DRAINING_MESSAGE,
} from './socket/roomState'
import { registerRoomLifecycleHandlers } from './socket/roomLifecycleHandlers'
import { registerLobbySettingsHandlers } from './socket/lobbySettingsHandlers'
import { registerGameplayHandlers } from './socket/gameplayHandlers'
import { registerMatchmakingHandlers, watchQuickMatchQueue } from './socket/matchmakingHandlers'
import { authenticateSocket } from './socket/auth'
import { cleanupPlayer, reclaimSeat, seatGraceTimers, LOBBY_GRACE_MS, SEAT_GRACE_MS } from './socket/playerCleanup'
import { cancelLobbyCountdown } from './socket/lobbyStart'
import { getRoomState } from './socket/roomView'
import { pendingQuickRatings } from './socket/quickRating'
import { registerRealtimeHandlers, startRealtime } from './socket/realtime'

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
 *   gameplayHandlers       submit_guess, powerup:use, and through chat.ts
 *                          send_chat, chat_react, chat_report, chat_sync
 *   matchmakingHandlers    quickMatch:join, quickMatch:cancel, bot_match:start
 *   realtime (presence, challenges, invites)
 *                          presence:list/query/activity, challenge:send/
 *                          respond/cancel, invite:send/respond; contract in
 *                          socket/realtimeContract.ts, every socket joins
 *                          `user:<id>`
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
 * The quick match queue pairs people by a hidden rating (socket/quickPairing.ts)
 * and the match it makes moves that rating for both: socket/quickRating.ts,
 * called from every way such a match can end.
 *
 * Reconnects: on join the server sends a `seat_token`. If the socket drops,
 * playerCleanup.holdSeat keeps the seat for SEAT_GRACE_MS (45 s; 3 min for a
 * player alone in a lobby) and the client can reclaim it with `rejoin_room` +
 * the token, then redraw with `sync_state`; after that the player is removed
 * (or forfeits, in a running game). Socket.IO's connection-state recovery
 * covers short blips on its own: the socket comes back with the same id, its
 * rooms and its missed packets, and the seat is reclaimed on connection.
 *
 * One process only. All of this state is in memory, so the app runs as a
 * single Railway replica (railway.json numReplicas 1): a second instance
 * would need @socket.io/redis-adapter AND shared room state. A deploy sends
 * SIGTERM; server.ts calls drainSockets(), which warns every client
 * (`server_restarting`), refuses new rooms and lets running matches finish.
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
    // A blip shorter than the seat grace comes back as the same socket, with
    // its rooms and the packets it missed. Middlewares are skipped on a
    // recovered connection, which keeps a reconnect storm after a network
    // flap off the pool of three DB connections.
    connectionStateRecovery: {
      maxDisconnectionDuration: SEAT_GRACE_MS,
      skipMiddlewares: true,
    },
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
    const now = Date.now()
    for (const [code, room] of rooms) {
      // The same rule as everywhere else: a room lives while any human seat
      // is connected or inside its grace. See roomIsAbandoned.
      if (roomIsAbandoned(room)) { destroyRoom(code); continue }
      // A held seat whose grace timer went missing would keep its room alive
      // forever. Anything well past the longest grace goes.
      for (const p of Array.from(room.players.values())) {
        if (p.disconnectedAt !== null && !seatGraceTimers.has(p.socketId) && now - p.disconnectedAt > LOBBY_GRACE_MS + 60_000) {
          cleanupPlayer(p.socketId, code)
        }
      }
    }
    for (const id of quickMatchQueue.keys()) {
      if (!io!.sockets.sockets.has(id)) { quickMatchQueue.delete(id); clearQuickMatchTimer(id) }
    }
  }, 60_000).unref()

  // Presence, duel challenges and party invites (socket/realtime.ts) ride
  // the same connection: one socket per signed-in tab.
  startRealtime()

  io!.on('connection', (socket) => {
    registerRoomLifecycleHandlers(socket)
    registerLobbySettingsHandlers(socket)
    registerGameplayHandlers(socket)
    registerMatchmakingHandlers(socket)
    registerRealtimeHandlers(socket)
    if (socket.recovered) resumeRecoveredSeat(socket)
    if (serverState.draining) socket.emit('server_restarting', { graceMs: Math.max(0, drainDeadline - Date.now()) })
  })

  return io
}

/**
 * A recovered connection keeps its id, `data` and rooms, but holdSeat already
 * marked the seat as away and armed its grace timer on the disconnect. Put it
 * back here so the grace cannot expire under a player who is in fact back.
 */
function resumeRecoveredSeat(socket: VersusSocket): void {
  const code = socket.data.roomCode
  if (!code) return
  const room = rooms.get(code)
  const player = room?.players.get(socket.id)
  if (!room || !player) {
    socket.data.roomCode = undefined
    socket.leave(code)
    return
  }
  reclaimSeat(room, player, socket.id, socket.id)
  socket.emit('seat_reclaimed', { roomCode: code })
  io?.to(code).emit('room_updated', getRoomState(room))
}

// ── Graceful drain (SIGTERM) ─────────────────────────────────────────────────

let drainDeadline = 0

/** A match that is still being played (or showing its last results). */
function liveMatchCount(): number {
  let n = 0
  for (const room of rooms.values()) {
    if (room.status !== 'lobby' && !roomIsAbandoned(room)) n++
  }
  return n
}

/**
 * Called by server.ts on SIGTERM. Tells every client a restart is coming,
 * stops anything new from starting (create/join/queue/bot and lobby starts
 * all check `serverState.draining`), and resolves once every running match
 * has finished (and its rating is written) or `maxMs` has passed, whichever
 * comes first.
 */
export async function drainSockets(maxMs: number): Promise<void> {
  if (!io) return
  serverState.draining = true
  drainDeadline = Date.now() + maxMs
  io.emit('server_restarting', { graceMs: maxMs })

  // Nobody waits in a queue that can no longer match them.
  for (const id of Array.from(quickMatchQueue.keys())) {
    quickMatchQueue.delete(id)
    clearQuickMatchTimer(id)
    const s = io.sockets.sockets.get(id)
    s?.leave('quickMatchQueue')
    s?.emit('error', DRAINING_MESSAGE)
  }
  watchQuickMatchQueue(false)
  // A lobby about to start would only be cut off.
  for (const [code, room] of rooms) {
    if (room.status === 'lobby') cancelLobbyCountdown(room, code)
  }

  while (Date.now() < drainDeadline && (liveMatchCount() > 0 || pendingQuickRatings() > 0)) {
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
}
