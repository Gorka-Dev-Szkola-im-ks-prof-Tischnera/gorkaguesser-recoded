import { prisma } from '@/lib/prisma'
import { loadPlayerCards } from '@/lib/cosmetics'
import { seatLimit } from '@/lib/versusModes'
import { io, type VersusSocket } from './io'
import { occupiedSeatCount, rooms } from './roomState'
import {
  STATUS_ORDER,
  blockedBetween,
  isConnected,
  isPubliclyOnline,
  hiddenOnlineFor,
  presenceStore,
  publicOnlineCount,
  publicOnlineCountFor,
  recentCoPlayers,
  recordCoPlayers,
  visiblePresence,
  type UserPresence,
} from './presenceStore'
import { allow, loadSocial, policyAllows, wireUserId } from './social'
import {
  isInvitePolicy,
  type OnlineListEntry,
  type OnlineListPayload,
  type PresenceEntry,
  type PresenceStatus,
} from './realtimeContract'
import type { RoomData } from './types'

/*
 * Presence over the shared socket: who is online, in a lobby or in a game.
 *
 * Every signed-in tab holds one connection (components/realtime). On connect
 * the socket joins `user:<id>`, the room every per-account event goes to
 * (challenges, invites, friends' presence), and is added to the store
 * (presenceStore.ts). Status is never reported by the client for versus: a
 * tick derives it from the versus rooms themselves (a seat in a lobby is
 * "w lobby", a seat in a running match "w grze"), so join, leave, start and
 * finish are all covered without a hook in the game code. A solo game is the
 * one thing the server cannot see; the tab reports it with
 * `presence:activity`.
 *
 * The tick (PRESENCE_TICK_MS) is the only place changes go out: it diffs each
 * player's visible state against what was last published and sends one
 * batched `presence:update` per recipient, to friends only. The public count
 * goes to everyone, at most every COUNT_EMIT_MIN_MS. Nothing is sent per
 * event, so a flapping tab or a burst of joins costs one message a tick.
 *
 * Privacy: showOnline false (or a block either way) reads as offline, and
 * that player is left out of every list and the count. A public lobby's
 * code goes to friends only; a private room's code never leaves the server.
 *
 * Pool of three: friends and blocks load in one query per tick for every
 * player who connected since the last one; lastActiveAt ("ostatnio aktywny")
 * is written at most once per LAST_ACTIVE_EVERY_MS per player, in one
 * updateMany per tick.
 */

export const PRESENCE_TICK_MS = 2000
const COUNT_EMIT_MIN_MS = 10_000
const LAST_ACTIVE_EVERY_MS = 5 * 60_000
const SOCIAL_REFRESH_MS = 5 * 60_000
const OTHERS_CAP = 30
const RECENT_CAP = 10

const STATUS_RANK: Record<PresenceStatus, number> = { online: 0, lobby: 1, game: 2 }

/** The room every per-account event goes to. */
export function userRoom(userId: number): string {
  return `user:${userId}`
}

/** Live sockets of an account, any tab. */
export function liveSocketsOf(userId: number): VersusSocket[] {
  const u = presenceStore().users.get(userId)
  if (!u || !io) return []
  const out: VersusSocket[] = []
  for (const id of u.sockets.keys()) {
    const s = io.sockets.sockets.get(id)
    if (s?.connected) out.push(s)
  }
  return out
}

/**
 * This socket counts for presence and pop-ups: connected, and its tab has the
 * realtime layer mounted (not detached on a page outside the app shell).
 */
export function isLiveSocket(socket: VersusSocket): boolean {
  const userId = socket.data.userId
  return Boolean(socket.connected && userId && presenceStore().users.get(userId)?.sockets.has(socket.id))
}

/** The tab reports a solo game in progress. */
export function isSoloSocket(socket: VersusSocket): boolean {
  const userId = socket.data.userId
  return Boolean(userId && presenceStore().users.get(userId)?.sockets.get(socket.id)?.solo)
}

/** The room a socket holds a seat in, if any. */
function seatedRoomOf(socketId: string): RoomData | undefined {
  const s = io?.sockets.sockets.get(socketId)
  const code = s?.data.roomCode
  const room = code ? rooms.get(code) : undefined
  return room && room.players.has(socketId) ? room : undefined
}

/** Status across every tab of the account: a game beats a lobby beats online. */
function derive(u: UserPresence): { status: PresenceStatus; room: string | null } {
  let status: PresenceStatus = 'online'
  let room: string | null = null
  for (const [id, sp] of u.sockets) {
    const r = seatedRoomOf(id)
    let s: PresenceStatus = 'online'
    let code: string | null = null
    if (r && r.status !== 'lobby') s = 'game'
    else if (sp.solo) s = 'game'
    else if (r) {
      s = 'lobby'
      // Friends may see (and join) a public custom lobby, never a private one.
      code = r.kind === 'custom' && !r.isPrivate ? r.code : null
    }
    if (STATUS_RANK[s] > STATUS_RANK[status]) { status = s; room = code }
  }
  return { status, room: status === 'lobby' ? room : null }
}

/**
 * The lobby this account could invite into right now: a custom room in its
 * lobby, with a seat free. Null otherwise.
 */
export function inviteRoomOf(userId: number): RoomData | null {
  for (const s of liveSocketsOf(userId)) {
    const r = seatedRoomOf(s.id)
    if (r && r.kind === 'custom' && r.status === 'lobby' && occupiedSeatCount(r) < seatLimit(r.settings)) return r
  }
  return null
}

function seatedUser(room: RoomData, userId: number): boolean {
  for (const p of room.players.values()) if (!p.bot && p.userId === userId) return true
  return false
}

/* ── The tick ─────────────────────────────────────────────────────────────── */

/** What each player was last published as ("game|" or "offline"). */
const published = new Map<number, string>()
/** Rooms whose current match was already recorded as "recent players". */
const recordedMatches = new WeakSet<RoomData>()
/** Run on every tick after presence (invites expire there). */
const tickHooks: Array<(now: number) => void> = []

export function onPresenceTick(fn: (now: number) => void): void {
  tickHooks.push(fn)
}

let ticking = false
let soonTimer: ReturnType<typeof setTimeout> | null = null
let loopTimer: ReturnType<typeof setInterval> | null = null
let lastCount = -1
let lastCountAt = 0
/** Count last sent to a viewer whose count leaves out someone blocked either way. */
const ownCountSent = new Map<number, number>()

function push(outbox: Map<number, PresenceEntry[]>, to: number, entry: PresenceEntry): void {
  const list = outbox.get(to)
  if (list) list.push(entry)
  else outbox.set(to, [entry])
}

function recordMatches(now: number): void {
  for (const room of rooms.values()) {
    if (room.status === 'lobby') { recordedMatches.delete(room); continue }
    if (recordedMatches.has(room)) continue
    recordedMatches.add(room)
    const ids: number[] = []
    for (const p of room.players.values()) if (!p.bot && p.userId) ids.push(p.userId)
    if (ids.length >= 2) recordCoPlayers(ids, now)
  }
}

/** One pass: reload friends, derive statuses, publish the changes. */
export async function presenceTick(): Promise<void> {
  if (ticking || !io) return
  ticking = true
  try {
    const s = presenceStore()
    let now = Date.now()
    const outbox = new Map<number, PresenceEntry[]>()

    // Friends and blocks: everyone new or invalidated, plus a slow refresh.
    for (const u of s.users.values()) {
      if (u.sockets.size > 0 && u.socialAt > 0 && now - u.socialAt > SOCIAL_REFRESH_MS) s.socialDirty.add(u.userId)
    }
    if (s.socialDirty.size > 0) {
      const ids = [...s.socialDirty].slice(0, 500)
      for (const id of ids) s.socialDirty.delete(id)
      const before = new Map(ids.map((id) => [id, new Set(s.users.get(id)?.friends ?? [])]))
      try {
        await loadSocial(ids)
        for (const id of ids) {
          const u = s.users.get(id)
          if (!u) continue
          s.republish.add(id)
          // Whoever stopped being a friend stops seeing this player.
          for (const lost of before.get(id) ?? []) {
            if (!u.friends.has(lost) && (s.users.get(lost)?.sockets.size ?? 0) > 0) {
              push(outbox, lost, { userId: id, status: 'offline', since: 0, room: null })
            }
          }
        }
      } catch (e) {
        console.error('[presence] loading friends failed', e)
        // Not retried in a tight loop: the slow refresh picks them up.
        for (const id of ids) {
          const u = s.users.get(id)
          if (u && u.socialAt === 0) u.socialAt = Date.now() - SOCIAL_REFRESH_MS + 30_000
        }
      }
      now = Date.now()
    }

    // Pairs a block or an unfriend split since the last tick: each side now
    // reads offline to the other (applyRealtimeRelation already changed the
    // sets, so the diff above cannot see them).
    if (s.dropped.length > 0) {
      for (const [a, b] of s.dropped.splice(0)) {
        for (const [to, who] of [[a, b], [b, a]] as const) {
          if ((s.users.get(to)?.sockets.size ?? 0) > 0) push(outbox, to, { userId: who, status: 'offline', since: 0, room: null })
        }
      }
    }

    recordMatches(now)

    const gone: number[] = []
    for (const u of s.users.values()) {
      const connected = isConnected(u, now)
      if (!connected) gone.push(u.userId)
      else if (u.sockets.size > 0) {
        const d = derive(u)
        if (d.status !== u.status) { u.status = d.status; u.since = now }
        u.room = d.room
      }
      // Friends not known yet: publish once they are.
      if (connected && u.socialAt === 0) continue

      const key = connected && u.showOnline ? `${u.status}|${u.room ?? ''}` : 'offline'
      const prev = published.get(u.userId) ?? 'offline'
      const forced = s.republish.delete(u.userId)
      if (key === prev && !forced) continue
      if (key === 'offline') published.delete(u.userId)
      else published.set(u.userId, key)
      if (key === prev && key === 'offline') continue

      const entry: PresenceEntry = key === 'offline'
        ? { userId: u.userId, status: 'offline', since: now, room: null }
        : { userId: u.userId, status: u.status, since: u.since, room: u.room }
      for (const f of u.friends) {
        if (u.blocked.has(f)) continue
        const fu = s.users.get(f)
        if (!fu || fu.sockets.size === 0 || fu.blocked.has(u.userId)) continue
        push(outbox, f, entry)
      }
    }
    for (const id of gone) {
      s.users.delete(id)
      published.delete(id)
    }

    for (const [to, entries] of outbox) io.to(userRoom(to)).emit('presence:update', entries)

    const count = publicOnlineCount(now)
    const broadcast = count !== lastCount && now - lastCountAt >= COUNT_EMIT_MIN_MS
    if (broadcast) {
      lastCount = count
      lastCountAt = now
    }
    // A viewer with a block (either way) on someone online gets the count
    // without them; everyone else, guests included, the plain one. A block
    // or unblock changes one viewer's count and not the plain one, so these
    // are diffed every tick against what that viewer was last sent. Only
    // players in a block row are looked at.
    const involved = new Set<number>()
    for (const u of s.users.values()) {
      if (u.blocked.size === 0) continue
      involved.add(u.userId)
      for (const id of u.blocked) involved.add(id)
    }
    const own: string[] = []
    for (const id of new Set([...involved, ...ownCountSent.keys()])) {
      const u = s.users.get(id)
      if (!u || u.sockets.size === 0) {
        ownCountSent.delete(id)
        continue
      }
      const hidden = involved.has(id) ? hiddenOnlineFor(id, now) : 0
      if (hidden === 0) {
        // Back on the plain count: the broadcast covers them, or they get it now.
        if (ownCountSent.delete(id) && !broadcast) io.to(userRoom(id)).emit('presence:count', Math.max(0, lastCount))
        continue
      }
      own.push(userRoom(id))
      const mine = Math.max(0, lastCount - hidden)
      if (broadcast || ownCountSent.get(id) !== mine) {
        ownCountSent.set(id, mine)
        io.to(userRoom(id)).emit('presence:count', mine)
      }
    }
    if (broadcast) {
      if (own.length > 0) io.except(own).emit('presence:count', count)
      else io.emit('presence:count', count)
    }

    // "Ostatnio aktywny": one write per player per LAST_ACTIVE_EVERY_MS, batched.
    const due: number[] = []
    for (const u of s.users.values()) {
      if (u.sockets.size > 0 && now - u.lastActiveWriteAt >= LAST_ACTIVE_EVERY_MS) {
        u.lastActiveWriteAt = now
        due.push(u.userId)
      }
    }
    if (due.length > 0) {
      prisma.user.updateMany({ where: { id: { in: due } }, data: { lastActiveAt: new Date(now) } })
        .catch((e) => console.error('[presence] lastActiveAt write failed', e))
    }

    for (const fn of tickHooks) {
      try { fn(now) } catch (e) { console.error('[presence] tick hook failed', e) }
    }
  } finally {
    ticking = false
  }
}

/** A tick soon (a new connection wants its friends loaded), debounced. */
function tickSoon(): void {
  if (soonTimer) return
  soonTimer = setTimeout(() => {
    soonTimer = null
    void presenceTick()
  }, 300)
  soonTimer.unref?.()
}

/** Started once by getSocketIO. */
export function startPresenceLoop(): void {
  if (loopTimer) return
  loopTimer = setInterval(() => { void presenceTick() }, PRESENCE_TICK_MS)
  loopTimer.unref?.()
}

/* ── Rows for the online list ─────────────────────────────────────────────── */

function sortRows(rows: OnlineListEntry[]): OnlineListEntry[] {
  return rows.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.since - a.since)
}

async function buildList(userId: number, withRecent: boolean): Promise<OnlineListPayload | null> {
  const s = presenceStore()
  const me = s.users.get(userId)
  if (!me) return null
  if (me.socialAt === 0) {
    try {
      await loadSocial([userId])
      s.republish.add(userId)
    } catch { /* the list still works, without the friends split */ }
  }
  const now = Date.now()
  const visible = (id: number) => id !== userId && isPubliclyOnline(s.users.get(id), now) && !blockedBetween(userId, id)

  const friendIds = [...me.friends].filter(visible)
  const recentIds = withRecent
    ? recentCoPlayers(userId).filter((id) => visible(id) && !me.friends.has(id)).slice(0, RECENT_CAP)
    : []
  const taken = new Set([...friendIds, ...recentIds])
  const otherIds: number[] = []
  for (const t of s.users.values()) {
    if (otherIds.length >= OTHERS_CAP) break
    if (!taken.has(t.userId) && visible(t.userId)) otherIds.push(t.userId)
  }

  // One cosmetics call for the whole list.
  const cards = await loadPlayerCards([...friendIds, ...recentIds, ...otherIds])
  const myRoom = inviteRoomOf(userId)
  const row = (id: number, friend: boolean): OnlineListEntry | null => {
    const t = s.users.get(id)
    const player = cards.get(id)
    if (!t || !player || !isPubliclyOnline(t)) return null
    const can = policyAllows(t.invitePolicy, { friends: friend, blocked: false })
    return {
      player,
      status: t.status,
      since: t.since,
      friend,
      canChallenge: can,
      canInvite: can && myRoom !== null && !seatedUser(myRoom, id),
      room: friend ? t.room : null,
    }
  }
  const rows = (ids: number[], friend: boolean) => sortRows(ids.map((id) => row(id, friend)).filter((r): r is OnlineListEntry => r !== null))

  return {
    count: publicOnlineCountFor(userId, now),
    friends: rows(friendIds, true),
    recent: rows(recentIds, false),
    others: rows(otherIds, false),
    myRoom: myRoom?.code ?? null,
    serverNow: now,
  }
}

/* ── Per-socket handlers ──────────────────────────────────────────────────── */

/**
 * Put this socket into the store (and `user:<id>`): it counts for presence
 * and gets the pop-ups. False when it already did.
 */
function attachSocket(socket: VersusSocket): boolean {
  const userId = socket.data.userId
  if (!userId) return false
  const s = presenceStore()
  const now = Date.now()
  let u = s.users.get(userId)
  if (u?.sockets.has(socket.id)) return false
  if (!u) {
    u = {
      userId,
      sockets: new Map(),
      goneAt: null,
      status: 'online',
      room: null,
      since: now,
      showOnline: s.privacy.get(userId)?.showOnline ?? socket.data.showOnline !== false,
      invitePolicy: s.privacy.get(userId)?.invitePolicy ?? (isInvitePolicy(socket.data.invitePolicy) ? socket.data.invitePolicy : 'friends'),
      friends: new Set(),
      blocked: new Set(),
      socialAt: 0,
      lastActiveWriteAt: 0,
    }
    s.users.set(userId, u)
  }
  u.sockets.set(socket.id, { solo: false })
  u.goneAt = null
  void socket.join(userRoom(userId))
  if (u.socialAt === 0) s.socialDirty.add(userId)
  tickSoon()
  return true
}

/**
 * The tab left the app shell (RealtimeProvider unmounted on /lern-map, the
 * landing page or a site page) but kept its socket, which the versus seat
 * may still need. It stops counting as this player being online: no
 * pop-ups reach it (they go to the player's other tabs, or become
 * Notifications), and it is never picked as the challenger's seat. False when
 * it was not attached.
 */
export function detachPresence(socket: VersusSocket): boolean {
  const userId = socket.data.userId
  const u = userId ? presenceStore().users.get(userId) : undefined
  if (!userId || !u || !u.sockets.delete(socket.id)) return false
  if (u.sockets.size === 0) u.goneAt = Date.now()
  void socket.leave(userRoom(userId))
  tickSoon()
  return true
}

/** The tab is back in the app shell. False when it never left. */
export function attachPresence(socket: VersusSocket): boolean {
  if (!attachSocket(socket)) return false
  socket.emit('presence:count', publicOnlineCountFor(socket.data.userId))
  return true
}

export function registerPresenceHandlers(socket: VersusSocket): void {
  const userId = socket.data.userId
  if (!userId) return
  attachSocket(socket)
  // The count right away, so the HUD's "● N" shows without waiting for the next change.
  socket.emit('presence:count', publicOnlineCountFor(userId))

  socket.on('presence:count', (_data: unknown, cb: unknown) => {
    if (typeof cb !== 'function') return
    cb(allow(userId, 'presence:count', 20, 60_000) ? publicOnlineCountFor(userId) : null)
  })

  socket.on('presence:list', async (data: unknown, cb: unknown) => {
    if (typeof cb !== 'function') return
    if (!allow(userId, 'presence:list', 20, 60_000)) return cb(null)
    const withRecent = Boolean(data && typeof data === 'object' && (data as { recent?: unknown }).recent === true)
    try {
      cb(await buildList(userId, withRecent))
    } catch (e) {
      console.error('[presence] list failed', e)
      cb(null)
    }
  })

  socket.on('presence:query', (data: unknown, cb: unknown) => {
    if (typeof cb !== 'function') return
    if (!allow(userId, 'presence:query', 30, 60_000)) return cb([])
    const raw = data && typeof data === 'object' ? (data as { userIds?: unknown }).userIds : undefined
    const ids = Array.isArray(raw)
      ? [...new Set(raw.slice(0, 100).map(wireUserId).filter((id): id is number => id !== null))]
      : []
    const t = Date.now()
    cb(ids.map((id) => visiblePresence(userId, id, t)))
  })

  socket.on('presence:activity', (data: unknown) => {
    if (!allow(userId, 'presence:activity', 30, 60_000)) return
    const sp = presenceStore().users.get(userId)?.sockets.get(socket.id)
    if (sp) sp.solo = Boolean(data && typeof data === 'object' && (data as { solo?: unknown }).solo === true)
  })

  socket.on('disconnect', () => {
    const cur = presenceStore().users.get(userId)
    if (!cur) return
    // A detached tab already left the set (and started the grace).
    if (cur.sockets.delete(socket.id) && cur.sockets.size === 0) cur.goneAt = Date.now()
  })
}
