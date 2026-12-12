'use client'

import type { Socket } from 'socket.io-client'
import { getVersusSocket } from '@/features/versus/versusSocket'
import type { RealtimeClientEvents, RealtimeServerEvents } from '@/lib/socket/realtimeContract'

/**
 * The realtime layer's view of the one Socket.IO connection a tab keeps.
 *
 * There is no second socket: presence, challenges and invites ride the versus
 * connection (features/versus/versusSocket.ts), which already outlives every
 * page, reclaims a seat after a reload and retries a failed handshake with
 * backoff. This only puts the realtime event map on it.
 */
export type RealtimeSocket = Socket<RealtimeServerEvents, RealtimeClientEvents>

export function getRealtimeSocket(): RealtimeSocket {
  return getVersusSocket() as unknown as RealtimeSocket
}

/* ── Attached to the app shell, or not ────────────────────────────────────
   The socket outlives RealtimeProvider: a soft navigation to /lern-map, the
   landing page or a site page unmounts the provider but keeps the
   connection (a versus seat may still need it). Nothing there would show a
   pop-up or follow a duel start, so the tab tells the server it is detached:
   it stops counting as online, and challenges and invites go to the
   player's other tabs or become Notifications. The server treats a new
   connection as attached, so a socket that reconnects while detached says
   so again straight away. */

let attached = false
let guardInstalled = false

function installGuard(s: RealtimeSocket): void {
  if (guardInstalled) return
  guardInstalled = true
  s.on('connect', () => {
    if (!attached) s.emit('realtime:detach')
  })
}

/** RealtimeProvider mounted: this tab is reachable again. */
export function attachRealtime(): void {
  const s = getRealtimeSocket()
  installGuard(s)
  attached = true
  if (s.connected) s.emit('realtime:attach')
}

/** RealtimeProvider unmounted: keep the socket, stop being reachable through it. */
export function detachRealtime(): void {
  const s = getRealtimeSocket()
  installGuard(s)
  attached = false
  if (s.connected) s.emit('realtime:detach')
}

/** Ack timeout: long enough for a slow phone, short enough to never hang a button. */
export const REALTIME_ACK_MS = 8000

type AckOf<E extends keyof RealtimeClientEvents> =
  Parameters<RealtimeClientEvents[E]> extends [unknown, (res: infer R) => void] ? R : never

/**
 * Emit with an ack and a timeout. Resolves null when the server did not
 * answer in time (offline, or the link dropped mid-request).
 */
export function emitWithAck<E extends 'presence:list' | 'presence:count' | 'presence:query' | 'challenge:send' | 'challenge:respond' | 'challenge:cancel' | 'invite:send' | 'invite:respond'>(
  event: E,
  data: Parameters<RealtimeClientEvents[E]>[0],
): Promise<AckOf<E> | null> {
  const s = getRealtimeSocket()
  if (!s.connected) return Promise.resolve(null)
  return new Promise((resolve) => {
    const emitter = s.timeout(REALTIME_ACK_MS) as unknown as {
      emit: (ev: string, payload: unknown, cb: (err: Error | null, res: AckOf<E>) => void) => void
    }
    emitter.emit(event, data, (err, res) => resolve(err ? null : res))
  })
}
