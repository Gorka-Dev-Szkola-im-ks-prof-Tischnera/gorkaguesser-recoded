import type { InvitePolicy, PresenceEntry, PresenceStatus, VisibleStatus } from './realtimeContract'

/**
 * Who is connected right now, and what they let others see. In memory, on
 * `globalThis`, because two module instances need the same map in one Node
 * process: the socket server (server.ts -> lib/socket.ts) writes it, and the
 * Next route bundles (app/api/presence/*, and 4-B's friends routes) read it
 * and push privacy changes into it. lib/cosmetics.ts shares its cache the
 * same way.
 *
 * No socket.io and no Prisma in here, so a route can import it. The socket
 * side that fills it is lib/socket/presence.ts.
 *
 * Multi-tab: a user is one entry with a map of socket ids. They are online
 * while any socket is connected, and for OFFLINE_GRACE_MS after the last one
 * goes, so a reload or a quick network flap never flickers a friend's list.
 */

/** A dropped last tab still counts as online for this long (a reload). */
export const OFFLINE_GRACE_MS = 8_000

export interface SocketPresence {
  /** This tab reports a solo game in progress (presence:activity). */
  solo: boolean
}

export interface UserPresence {
  userId: number
  sockets: Map<string, SocketPresence>
  /** When the last socket went, or null while one is connected. */
  goneAt: number | null
  /** Derived each tick by presence.ts from the versus rooms and solo flags. */
  status: PresenceStatus
  /** A public lobby the player sits in (friends may join it), else null. */
  room: string | null
  /** When `status` last changed. */
  since: number
  /** User.showOnline: false looks offline to everyone. */
  showOnline: boolean
  /** User.invitePolicy. */
  invitePolicy: InvitePolicy
  /** Accepted friends (either direction of the Friendship row). */
  friends: Set<number>
  /** A Friendship row with status 'blocked' in either direction. */
  blocked: Set<number>
  /** When friends/blocked were loaded; 0 = not yet. */
  socialAt: number
  /** Last lastActiveAt write for this user (epoch ms), 0 = none this process. */
  lastActiveWriteAt: number
}

interface Store {
  users: Map<number, UserPresence>
  /** Users whose friends/blocked must be reloaded on the next tick. */
  socialDirty: Set<number>
  /** Users whose visible state must be re-published on the next tick. */
  republish: Set<number>
  /** userId -> (co-player id -> last match together, epoch ms). */
  recent: Map<number, Map<number, number>>
  /**
   * Privacy saved through /api/presence/settings in this process. A socket
   * that comes back through connection-state recovery skips the auth
   * middleware and keeps the handshake's copy, so this one wins over it.
   */
  privacy: Map<number, { showOnline: boolean; invitePolicy: InvitePolicy }>
  /**
   * Pairs that stopped seeing each other between ticks (applyRealtimeRelation
   * already took them out of the sets): the tick tells each side the other
   * now reads offline.
   */
  dropped: Array<[number, number]>
}

const g = globalThis as unknown as { __ggPresenceStore?: Store }

export function presenceStore(): Store {
  if (!g.__ggPresenceStore) {
    g.__ggPresenceStore = { users: new Map(), socialDirty: new Set(), republish: new Set(), recent: new Map(), privacy: new Map(), dropped: [] }
  }
  // A store left by an older copy of this module (dev reload) may predate a field.
  g.__ggPresenceStore.privacy ??= new Map()
  g.__ggPresenceStore.dropped ??= []
  return g.__ggPresenceStore
}

/** Connected, or inside the grace after the last tab went. */
export function isConnected(u: UserPresence | undefined, now = Date.now()): boolean {
  if (!u) return false
  if (u.sockets.size > 0) return true
  return u.goneAt !== null && now - u.goneAt < OFFLINE_GRACE_MS
}

/** Online and showing it. What everyone (count, lists) goes by. */
export function isPubliclyOnline(u: UserPresence | undefined, now = Date.now()): u is UserPresence {
  return u !== undefined && isConnected(u, now) && u.showOnline
}

/** Either side blocked the other. Needs one of the two connected (loaded). */
export function blockedBetween(a: number, b: number): boolean {
  const users = presenceStore().users
  return Boolean(users.get(a)?.blocked.has(b) || users.get(b)?.blocked.has(a))
}

/** Friends, as far as either loaded side knows. */
export function friendsBetween(a: number, b: number): boolean {
  const users = presenceStore().users
  return Boolean(users.get(a)?.friends.has(b) || users.get(b)?.friends.has(a))
}

/**
 * `target` as `viewerId` may see it. Hidden, blocked and absent all read
 * offline, with no difference a viewer could tell apart. The lobby code
 * goes to friends only.
 */
export function visiblePresence(viewerId: number, targetId: number, now = Date.now()): PresenceEntry {
  const users = presenceStore().users
  const t = users.get(targetId)
  if (targetId === viewerId && t && isConnected(t, now)) {
    return { userId: targetId, status: t.status, since: t.since, room: t.room }
  }
  if (!isPubliclyOnline(t, now) || blockedBetween(viewerId, targetId)) {
    return { userId: targetId, status: 'offline', since: 0, room: null }
  }
  const friend = friendsBetween(viewerId, targetId)
  return { userId: targetId, status: t.status, since: t.since, room: friend ? t.room : null }
}

/** For server pages and routes: many players at once, as one viewer sees them. */
export function presenceFor(viewerId: number, userIds: Iterable<number>): Map<number, PresenceEntry> {
  const now = Date.now()
  const out = new Map<number, PresenceEntry>()
  for (const id of userIds) {
    if (Number.isInteger(id) && id > 0 && !out.has(id)) out.set(id, visiblePresence(viewerId, id, now))
  }
  return out
}

/** Everyone online who shows it. */
export function publicOnlineCount(now = Date.now()): number {
  let n = 0
  for (const u of presenceStore().users.values()) if (isPubliclyOnline(u, now)) n++
  return n
}

/**
 * Players among the public count that `viewerId` must not see: a block either
 * way. Subtracted from the count that viewer gets, so watching the online count
 * never tells a blocker when the other side comes or goes.
 */
export function hiddenOnlineFor(viewerId: number, now = Date.now()): number {
  const s = presenceStore()
  const me = s.users.get(viewerId)
  let n = 0
  const seen = new Set<number>()
  const consider = (id: number) => {
    if (id === viewerId || seen.has(id)) return
    seen.add(id)
    if (isPubliclyOnline(s.users.get(id), now) && blockedBetween(viewerId, id)) n++
  }
  if (me) for (const id of me.blocked) consider(id)
  // The other side's block of me, when only their row is loaded.
  for (const u of s.users.values()) if (u.blocked.has(viewerId)) consider(u.userId)
  return n
}

/** The public count as `viewerId` sees it. */
export function publicOnlineCountFor(viewerId: number | null | undefined, now = Date.now()): number {
  const base = publicOnlineCount(now)
  return viewerId ? Math.max(0, base - hiddenOnlineFor(viewerId, now)) : base
}

/** Is this account connected at all (any tab), regardless of what it shows? */
export function hasLiveSocket(userId: number): boolean {
  return (presenceStore().users.get(userId)?.sockets.size ?? 0) > 0
}

/**
 * A privacy switch changed (app/api/presence/settings). Applied at once to a
 * connected player; the next tick tells their friends.
 */
export function setPresencePrivacy(userId: number, patch: { showOnline?: boolean; invitePolicy?: InvitePolicy }): void {
  const s = presenceStore()
  const u = s.users.get(userId)
  const saved = s.privacy.get(userId) ?? { showOnline: u?.showOnline ?? true, invitePolicy: u?.invitePolicy ?? 'friends' }
  s.privacy.set(userId, { ...saved, ...patch })
  if (!u) return
  if (patch.showOnline !== undefined) u.showOnline = patch.showOnline
  if (patch.invitePolicy !== undefined) u.invitePolicy = patch.invitePolicy
  s.republish.add(userId)
}

/**
 * Friendships changed for these players (a request accepted, an unfriend, a
 * block). Call it from any route that writes Friendship rows: the socket
 * server reloads their friends on its next tick (one batched query) and
 * re-publishes their presence to the new set. Users who are not connected are
 * skipped; they load fresh when they connect.
 */
export function invalidateRealtimeSocial(userIds: Iterable<number>): void {
  const s = presenceStore()
  for (const id of userIds) {
    if (s.users.has(id)) {
      s.socialDirty.add(id)
      s.republish.add(id)
    }
  }
}

/**
 * The same change, applied to the in-memory sets at once, for the writes that
 * must not wait for the next tick's reload: a block hides the pair from each
 * other's lists straight away, and an unfriend drops the friend-only view.
 * The reload that invalidateRealtimeSocial schedules still follows and is the
 * source of truth (an unblock, which may leave the other side's block in
 * place, is left to it). Challenges and invites never trust these sets: they
 * read the pair from the database (lib/socket/social.ts gateSend).
 */
export function applyRealtimeRelation(a: number, b: number, change: 'blocked' | 'unfriended' | 'friends'): void {
  if (a === b) return
  const s = presenceStore()
  const ua = s.users.get(a)
  const ub = s.users.get(b)
  if (change !== 'friends' && (ua || ub)) s.dropped.push([a, b])
  for (const [me, other] of [[ua, b], [ub, a]] as const) {
    if (!me) continue
    if (change === 'blocked') {
      me.friends.delete(other)
      me.blocked.add(other)
    } else if (change === 'unfriended') {
      me.friends.delete(other)
    } else if (!me.blocked.has(other)) {
      me.friends.add(other)
    }
  }
  invalidateRealtimeSocial([a, b])
}

/** Co-players from recent matches, newest first, within `maxAgeMs`. */
export function recentCoPlayers(userId: number, maxAgeMs = 24 * 60 * 60_000, limit = 20): number[] {
  const m = presenceStore().recent.get(userId)
  if (!m) return []
  const now = Date.now()
  return [...m.entries()]
    .filter(([, at]) => now - at <= maxAgeMs)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id)
}

/** Remember that these accounts just played a match together. */
export function recordCoPlayers(userIds: number[], now = Date.now()): void {
  const recent = presenceStore().recent
  for (const a of userIds) {
    let m = recent.get(a)
    if (!m) { m = new Map(); recent.set(a, m) }
    for (const b of userIds) if (b !== a) { m.delete(b); m.set(b, now) }
    // Keep the newest 30 per player.
    while (m.size > 30) m.delete(m.keys().next().value as number)
  }
  // And a bound on players remembered at all.
  while (recent.size > 5000) recent.delete(recent.keys().next().value as number)
}

/** The status order a list sorts by: free first. */
export const STATUS_ORDER: Record<VisibleStatus, number> = { online: 0, lobby: 1, game: 2, offline: 3 }
