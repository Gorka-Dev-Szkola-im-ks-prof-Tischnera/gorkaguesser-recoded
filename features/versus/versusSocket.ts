'use client'

import { io, type Socket } from 'socket.io-client'
import { create } from 'zustand'
import type {
  ClientToServerEvents,
  RoomState,
  ServerToClientEvents,
} from '@/lib/versusTypes'

export type VersusSocket = Socket<ServerToClientEvents, ClientToServerEvents>

/**
 * The versus connection, owned by the module rather than by a component.
 *
 * The versus page used to call `io()` inside a `useEffect` and `disconnect()`
 * in its cleanup, so navigating anywhere — to the shop, to your profile — tore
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
    /* storage unavailable — the in-memory seat still covers client navigation */
  }
}

interface VersusSessionState {
  /** The room we believe we are seated in, or null. */
  roomCode: string | null
  seatToken: string | null
  /** Latest broadcast room state, kept fresh even while the page is unmounted. */
  room: RoomState | null
  connected: boolean
  /** True once the player has been seated — drives the dock's visibility. */
  inRoom: boolean
  setSeat: (seat: StoredSeat | null) => void
  setRoom: (room: RoomState | null) => void
  setConnected: (connected: boolean) => void
  clear: () => void
}

export const useVersusSession = create<VersusSessionState>((set) => ({
  roomCode: null,
  seatToken: null,
  room: null,
  connected: false,
  inRoom: false,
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
  clear: () => {
    writeStoredSeat(null)
    set({ roomCode: null, seatToken: null, room: null, inRoom: false })
  },
}))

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

  socket = io({ path: '/api/socket' }) as VersusSocket
  const store = useVersusSession.getState()

  socket.on('connect', () => {
    useVersusSession.getState().setConnected(true)
    // Reclaim the seat after a reconnect or a reload. The server holds it for
    // 45 s, so a refresh mid-match no longer costs the game.
    const { roomCode, seatToken } = useVersusSession.getState()
    const seat = roomCode && seatToken ? { roomCode, seatToken } : readStoredSeat()
    if (!seat) return
    socket?.emit('rejoin_room', seat, (ok) => {
      if (ok) useVersusSession.getState().setSeat(seat)
      else useVersusSession.getState().clear()
    })
  })

  socket.on('disconnect', () => useVersusSession.getState().setConnected(false))

  socket.on('seat_token', (seat) => useVersusSession.getState().setSeat(seat))

  socket.on('room_updated', (room) => {
    const s = useVersusSession.getState()
    // Ignore broadcasts from a room we are not seated in — the socket can still
    // be in a stale room channel for a tick after leaving.
    if (s.roomCode && room.code !== s.roomCode) return
    s.setRoom(room)
  })

  socket.on('kicked', () => useVersusSession.getState().clear())

  // Restore a seat recorded before a full reload, so `connect` can replay it.
  const stored = readStoredSeat()
  if (stored) store.setSeat(stored)

  return socket
}

/**
 * Is there a seat recorded for this tab?
 *
 * Lets the dock decide whether to open a connection at all. Without this it
 * would either miss the seat after a hard reload, or have to call
 * `getVersusSocket()` on every page for every visitor — one socket per browsing
 * guest, to render nothing.
 */
export function hasStoredSeat(): boolean {
  return readStoredSeat() !== null
}

/** Leave deliberately: the server drops the seat immediately, no grace. */
export function leaveVersusRoom() {
  socket?.emit('leave_room')
  useVersusSession.getState().clear()
}

/**
 * Tear the connection down for real. Only for logout — ordinary navigation must
 * NOT call this, or we are back to the bug this module exists to fix.
 */
export function destroyVersusSocket() {
  socket?.disconnect()
  socket = null
  useVersusSession.getState().clear()
}
