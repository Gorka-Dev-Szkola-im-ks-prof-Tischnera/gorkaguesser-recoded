import type { Server as SocketIOServer, Socket } from 'socket.io'

/**
 * Deliberately bare (default generic args): the constructor call in
 * `lib/socket.ts` instantiates `SocketIOServer<ClientToServerEvents,
 * ServerToClientEvents, Record<string, never>, SocketData>`, but every
 * consumer here — including that constructor's own call site — only ever
 * reads/writes through these bare aliases. Keep them bare; narrowing them to
 * the strict generics would newly enforce `ClientToServerEvents` /
 * `ServerToClientEvents` on every `socket.on(...)` and `io!.to(...).emit(...)`
 * across every handler module, which is not how this code type-checks today.
 */
export type VersusServerSocket = SocketIOServer
export type VersusSocket = Socket

/**
 * The Socket.IO server singleton. Every other module in `lib/socket/` imports
 * this `io` binding by name rather than keeping its own reference — ES module
 * named exports are live bindings, so a read anywhere sees whatever
 * `setIO()` most recently set, including the real server once
 * `getSocketIO()` calls `setIO()` at boot.
 */
export let io: VersusServerSocket | null = null

export function setIO(server: VersusServerSocket): void {
  io = server
}
