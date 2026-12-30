'use client'

import { io, type Socket } from 'socket.io-client'
import { create } from 'zustand'
import { toast } from '@/components/redesign/app/say'
import type {
  ClientToServerEvents,
  RoomState,
  ServerToClientEvents,
  SyncStatePayload,
} from '@/lib/versusTypes'
import { attachPowerUpListeners } from './powerUpStore'

export type VersusSocket = Socket<ServerToClientEvents, ClientToServerEvents>

/**
 * The versus connection, owned by the module rather than by a component.
 *
 * The versus page used to call `io()` inside a `useEffect` and `disconnect()`
 * in its cleanup, so navigating anywhere (to the shop, to your profile) tore
 * the socket down and dropped you out of the room you were sitting in. Hoisting
 * it here means the connection outlives every page: you can go and look
 * something up and come back to your lobby.
 *
 * Nothing in here renders. `useVersusSession` is the shared slice that both the
 * versus page and the dock read; per-round gameplay state stays local to the
 * page, which is the only thing that draws it.
 */

let socket: VersusSocket | null = null

const SEAT_STORAGE_KEY = 'gg-versus-seat'

/** Ack timeouts: long enough for a slow phone, short enough to never hang a button. */
const ACK_TIMEOUT_MS = 8000

/**
 * A rejection from the server's auth middleware. socket.io-client does not
 * reconnect after one by itself, which is how a single DB hiccup at the
 * handshake used to leave the dock saying "Wracam do pokoju…" forever.
 * A transient failure is retried with backoff for as long as it takes; a
 * plain "unauthorized" (logged out, banned) only a few times.
 */
const AUTH_UNAUTHORIZED = 'unauthorized'
const MAX_UNAUTHORIZED_RETRIES = 3
const MAX_RETRY_DELAY_MS = 30_000

interface StoredSeat {
  roomCode: string
  seatToken: string
}

/**
 * The seat survives a full page reload, which is the case the in-memory copy
 * cannot cover. Wrapped because Safari private mode throws on access.
 */
function readStoredSeat(): StoredSeat | null {
  try {
    const raw = sessionStorage.getItem(SEAT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredSeat>
    if (typeof parsed?.roomCode !== 'string' || typeof parsed?.seatToken !== 'string') return null
    return { roomCode: parsed.roomCode, seatToken: parsed.seatToken }
  } catch {
    return null
  }
}

function writeStoredSeat(seat: StoredSeat | null) {
  try {
    if (seat) sessionStorage.setItem(SEAT_STORAGE_KEY, JSON.stringify(seat))
    else sessionStorage.removeItem(SEAT_STORAGE_KEY)
  } catch {
    /* storage unavailable: the in-memory seat still covers client navigation */
  }
}

interface VersusSessionState {
  /** The room we believe we are seated in, or null. */
  roomCode: string | null
  seatToken: string | null
  /** Latest broadcast room state, kept fresh even while the page is unmounted. */
  room: RoomState | null
  connected: boolean
  /** True once the player has been seated: drives the dock's visibility. */
  inRoom: boolean
  /**
   * A stored seat is being reclaimed (after a reload or a reconnect) and the
   * server has not answered yet. The page shows "Wracam do pokoju…" instead
   * of flashing the room browser.
   */
  restoring: boolean
  /** Why the seat was lost (rejoin refused, taken over by another tab). */
  seatLostReason: string | null
  /** The server announced a restart (SIGTERM drain). */
  serverRestarting: boolean
  setSeat: (seat: StoredSeat | null) => void
  setRoom: (room: RoomState | null) => void
  setConnected: (connected: boolean) => void
  setRestoring: (restoring: boolean) => void
  /** Drop the seat and remember why, for the page to show. */
  loseSeat: (reason: string) => void
  consumeSeatLost: () => void
  clear: () => void
}

export const useVersusSession = create<VersusSessionState>((set) => ({
  roomCode: null,
  seatToken: null,
  room: null,
  connected: false,
  inRoom: false,
  restoring: false,
  seatLostReason: null,
  serverRestarting: false,
  setSeat: (seat) => {
    writeStoredSeat(seat)
    set({
      roomCode: seat?.roomCode ?? null,
      seatToken: seat?.seatToken ?? null,
      inRoom: seat !== null,
    })
  },
  setRoom: (room) => set({ room }),
  setConnected: (connected) => set({ connected }),
  setRestoring: (restoring) => set({ restoring }),
  loseSeat: (reason) => {
    writeStoredSeat(null)
    set({ roomCode: null, seatToken: null, room: null, inRoom: false, restoring: false, seatLostReason: reason })
  },
  consumeSeatLost: () => set({ seatLostReason: null }),
  clear: () => {
    writeStoredSeat(null)
    set({ roomCode: null, seatToken: null, room: null, inRoom: false, restoring: false })
  },
}))

// ── "Settled": connected, and any stored seat has been answered for ─────────

let settleWaiters: (() => void)[] = []

function flushSettled() {
  const waiting = settleWaiters
  settleWaiters = []
  for (const resolve of waiting) resolve()
}

/**
 * Resolves once the socket is connected and the automatic rejoin (if there
 * was a stored seat) has been answered. A join or queue request sent before
 * that would race the rejoin: buffered emits go out before the `connect`
 * handler runs, so a join could land first and the rejoin then drag the
 * socket back into the old room.
 */
export function whenVersusSettled(maxWaitMs = 10_000): Promise<void> {
  const s = getVersusSocket()
  if (s.connected && !useVersusSession.getState().restoring) return Promise.resolve()
  // Bounded: with the server down the caller's own ack timeout reports it,
  // instead of a button that waits forever.
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, maxWaitMs)
    settleWaiters.push(() => { clearTimeout(timer); resolve() })
  })
}

// ── Reconnect with backoff after a middleware rejection ──────────────────────

let retryTimer: ReturnType<typeof setTimeout> | null = null
let retryAttempt = 0

function scheduleReconnect() {
  if (retryTimer || !socket) return
  const base = Math.min(MAX_RETRY_DELAY_MS, 1000 * 2 ** retryAttempt)
  const delay = Math.round(base * (0.8 + Math.random() * 0.4))
  retryAttempt++
  retryTimer = setTimeout(() => {
    retryTimer = null
    if (socket && !socket.connected) socket.connect()
  }, delay)
}

/**
 * The connection, created on first use and then kept for the tab's lifetime.
 *
 * The listeners attached here are permanent and deliberately few: they are the
 * ones that must keep working while the player is looking at another page. The
 * versus page attaches its own gameplay listeners on top and removes those (and
 * only those) when it unmounts.
 */
export function getVersusSocket(): VersusSocket {
  if (socket) return socket

  // WebSocket first: no sticky-session dependency, and one long-lived
  // connection instead of a poll loop. A network that blocks it falls back
  // to long-polling.
  const s = io({ path: '/api/socket', transports: ['websocket', 'polling'], tryAllTransports: true }) as VersusSocket
  socket = s
  const store = useVersusSession.getState()

  s.on('connect', () => {
    retryAttempt = 0
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null }
    useVersusSession.getState().setConnected(true)

    // Reclaim the seat after a reconnect or a reload. The server holds it for
    // 45 s (3 min for a player alone in a lobby).
    const { roomCode, seatToken } = useVersusSession.getState()
    const seat = roomCode && seatToken ? { roomCode, seatToken } : readStoredSeat()
    if (!seat) {
      useVersusSession.getState().setRestoring(false)
      flushSettled()
      return
    }
    useVersusSession.getState().setRestoring(true)
    s.timeout(ACK_TIMEOUT_MS).emit('rejoin_room', seat, (err, ok, reason) => {
      const now = useVersusSession.getState()
      if (err) {
        // No answer (the link dropped again). The next `connect` retries.
        now.setRestoring(false)
        flushSettled()
        return
      }
      if (ok) {
        now.setSeat(seat)
        now.setRestoring(false)
      } else if (now.seatToken === null || now.seatToken === seat.seatToken) {
        // Only forget the seat we tried. A newer seat (a join that landed in
        // the meantime) is not this answer's to clear.
        now.loseSeat(reason ? `Nie udało się wrócić do pokoju: ${reason}` : 'Nie udało się wrócić do pokoju')
      } else {
        now.setRestoring(false)
      }
      flushSettled()
    })
  })

  s.on('disconnect', (reason) => {
    useVersusSession.getState().setConnected(false)
    // The server closed this socket on purpose (a restart): socket.io does not
    // come back from that by itself.
    if (reason === 'io server disconnect') scheduleReconnect()
  })

  s.on('connect_error', (err) => {
    useVersusSession.getState().setConnected(false)
    // Transport-level failures are retried by socket.io's own reconnection.
    if (s.active) return
    if (err.message === AUTH_UNAUTHORIZED && retryAttempt >= MAX_UNAUTHORIZED_RETRIES) {
      const st = useVersusSession.getState()
      if (st.restoring || st.inRoom) st.loseSeat('Sesja wygasła. Zaloguj się ponownie, żeby grać.')
      flushSettled()
      return
    }
    scheduleReconnect()
  })

  s.on('seat_token', (seat) => useVersusSession.getState().setSeat(seat))

  s.on('room_updated', (room) => {
    const st = useVersusSession.getState()
    // Ignore broadcasts from a room we are not seated in: the socket can still
    // be in a stale room channel for a tick after leaving.
    if (st.roomCode && room.code !== st.roomCode) return
    st.setRoom(room)
  })

  s.on('kicked', () => useVersusSession.getState().clear())

  // Power-ups: grants and hints can land on any screen (powerUpStore.ts).
  attachPowerUpListeners(s)

  s.on('seat_moved', () => {
    useVersusSession.getState().loseSeat('Ten pokój jest teraz otwarty w innej karcie albo na innym urządzeniu.')
  })

  s.on('seat_released', (reason) => {
    useVersusSession.getState().loseSeat(reason)
  })

  s.on('server_restarting', ({ graceMs }) => {
    useVersusSession.setState({ serverRestarting: true })
    toast.warning('Serwer zaraz się zrestartuje', {
      id: 'gg-server-restarting',
      description: graceMs > 0
        ? 'Trwające mecze dokończą się normalnie. Nowe pokoje ruszą za około minutę.'
        : 'Za chwilę wracamy. Nowe pokoje ruszą za około minutę.',
      duration: 12_000,
    })
  })

  // Restore a seat recorded before a full reload, so `connect` can replay it.
  // Marked as restoring straight away, so the page paints "Wracam do pokoju…"
  // and not the room browser while the socket comes up.
  const stored = readStoredSeat()
  if (stored) {
    store.setSeat(stored)
    store.setRestoring(true)
  }

  return s
}

/**
 * Ask the server what this seat should be showing (lobby, live round, round
 * results). Resolves null when the socket holds no seat, and undefined when
 * the server did not answer in time.
 */
export function syncVersusState(): Promise<SyncStatePayload | null | undefined> {
  const s = getVersusSocket()
  return new Promise((resolve) => {
    s.timeout(ACK_TIMEOUT_MS).emit('sync_state', (err, state) => resolve(err ? undefined : state))
  })
}

/**
 * Is there a seat recorded for this tab?
 *
 * Lets the dock decide whether to open a connection at all. Without this it
 * would either miss the seat after a hard reload, or have to call
 * `getVersusSocket()` on every page for every visitor: one socket per browsing
 * guest, to render nothing.
 */
export function hasStoredSeat(): boolean {
  return readStoredSeat() !== null
}

/** Leave deliberately: the server drops the seat immediately, no grace. */
export function leaveVersusRoom() {
  socket?.emit('leave_room')
  useVersusSession.getState().clear()
  flushSettled()
}

/**
 * Tear the connection down for real. Only for logout: ordinary navigation must
 * NOT call this, or we are back to the bug this module exists to fix.
 */
export function destroyVersusSocket() {
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null }
  socket?.disconnect()
  socket = null
  useVersusSession.getState().clear()
  flushSettled()
}
