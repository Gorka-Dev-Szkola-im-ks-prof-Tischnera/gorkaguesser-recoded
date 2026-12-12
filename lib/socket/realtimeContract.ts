/**
 * The realtime social layer's wire contract: presence, duel challenges and
 * party invites. Shared by the socket server (lib/socket/presence.ts,
 * challenges.ts, invites.ts) and the client (components/realtime/*).
 *
 * Plain types and constants only: no Prisma, no socket.io, no React, so a
 * client component can import it without pulling server code along.
 *
 * These events ride the same Socket.IO connection as versus (path
 * /api/socket, one per tab). The versus contract stays in lib/versusTypes.ts;
 * the client reads this one through a typed view of the same socket
 * (components/realtime/realtimeSocket.ts).
 *
 * Nothing here ever carries an email or any other private account field: a
 * player on the wire is a PlayerCard (lib/playerCosmetics.ts), which is the
 * public look and nothing else.
 */
import type { PlayerCard } from '@/lib/playerCosmetics'
import type { Gamemode } from '@/lib/versusTypes'

/* ── Presence ─────────────────────────────────────────────────────────────── */

/** What a connected player is doing, as the server derives it. */
export type PresenceStatus = 'online' | 'lobby' | 'game'

/** As another player sees it: hidden, blocked and gone all read 'offline'. */
export type VisibleStatus = PresenceStatus | 'offline'

/** Chip copy for each status. */
export const PRESENCE_LABELS: Record<VisibleStatus, string> = {
  online: 'online',
  lobby: 'w lobby',
  game: 'w grze',
  offline: 'offline',
}

/** "Kto może mnie zapraszać" (User.invitePolicy). */
export type InvitePolicy = 'everyone' | 'friends' | 'nobody'

export const INVITE_POLICIES: readonly InvitePolicy[] = ['everyone', 'friends', 'nobody'] as const

export const INVITE_POLICY_LABELS: Record<InvitePolicy, string> = {
  everyone: 'Wszyscy',
  friends: 'Znajomi',
  nobody: 'Nikt',
}

export function isInvitePolicy(v: unknown): v is InvitePolicy {
  return v === 'everyone' || v === 'friends' || v === 'nobody'
}

/**
 * One player's presence as one viewer may see it. `room` is the code of a
 * public lobby the player sits in, sent to friends only (so "Dołącz" can
 * work); never a private room's code.
 */
export interface PresenceEntry {
  userId: number
  status: VisibleStatus
  /** When this status began (epoch ms, server clock). */
  since: number
  room?: string | null
}

/** A row of the online list. */
export interface OnlineListEntry {
  player: PlayerCard
  status: PresenceStatus
  since: number
  friend: boolean
  /** Their "Kto może mnie zapraszać" lets this viewer challenge them. */
  canChallenge: boolean
  /** As above, and the viewer sits in a lobby with a free seat. */
  canInvite: boolean
  /** A friend's public lobby, for "Dołącz". */
  room?: string | null
}

export interface OnlineListPayload {
  /** Everyone online who shows it, the viewer included. */
  count: number
  /** Online friends, the busiest last: online, then lobby, then game. */
  friends: OnlineListEntry[]
  /** Other online players who show it (capped). */
  others: OnlineListEntry[]
  /** Players from the viewer's recent matches who are online (only when asked). */
  recent: OnlineListEntry[]
  /** The viewer's own lobby, when invites can be sent from it. */
  myRoom: string | null
  serverNow: number
}

/* ── Challenges and invites ───────────────────────────────────────────────── */

/** How long a duel challenge waits for an answer. */
export const CHALLENGE_TTL_MS = 30_000

/** The longest an invite lives; it also ends when the room starts or closes. */
export const INVITE_TTL_MS = 10 * 60_000

/** Sends per account: challenges and invites have separate buckets. */
export const SEND_LIMITS = {
  challenge: { perMinute: 5, perHour: 20 },
  invite: { perMinute: 8, perHour: 40 },
} as const

/** Why a send or an answer was refused. The message is what the client shows. */
export type RefusalCode =
  | 'auth'
  | 'rate_limited'
  | 'bad_target'
  | 'self'
  | 'banned'
  | 'blocked'
  | 'policy_nobody'
  | 'policy_friends'
  | 'pending'
  | 'in_match'
  | 'room'
  | 'room_full'
  | 'already_in_room'
  | 'draining'
  | 'expired'
  | 'not_yours'
  | 'busy'
  | 'unavailable'
  | 'failed'

export interface Refusal {
  ok: false
  code: RefusalCode
  /** Polish, shown as is. */
  error: string
}

/**
 * The answer to `challenge:send` / `invite:send`.
 * `live`: the target's tabs have it (or the target hides their presence, in
 * which case the sender is told the same thing). `notified`: the target is
 * offline and got a Notification instead; nothing is pending.
 */
export type SendResult =
  | { ok: true; id: string | null; expiresAt: number | null; delivery: 'live' | 'notified'; to: PlayerCard }
  | Refusal

export type RespondResult = { ok: true; roomCode?: string } | Refusal

export interface ChallengeIncoming {
  id: string
  from: PlayerCard
  expiresAt: number
  serverNow: number
}

export interface ChallengeOutgoing {
  id: string
  to: PlayerCard
  expiresAt: number
  serverNow: number
}

export type ChallengeCloseReason =
  | 'accepted'
  | 'declined'
  | 'timeout'
  | 'cancelled'
  | 'failed'

export interface ChallengeClosed {
  id: string
  reason: ChallengeCloseReason
  /** For the side that did not act: what happened, in Polish. */
  message?: string
  roomCode?: string
}

/** Sent only to the two sockets the server seated: go to /versus?join=CODE. */
export interface ChallengeStart {
  id: string
  roomCode: string
}

export interface InviteIncoming {
  id: string
  from: PlayerCard
  roomCode: string
  mode: Gamemode
  modeLabel: string
  expiresAt: number
  serverNow: number
}

export type InviteCloseReason = 'joined' | 'declined' | 'room_started' | 'room_closed' | 'expired'

export interface InviteClosed {
  id: string
  reason: InviteCloseReason
}

/** To the inviter: what the invited player chose. */
export interface InviteAnswered {
  id: string
  to: PlayerCard
  accepted: boolean
}

/* ── Event maps ───────────────────────────────────────────────────────────── */

export interface RealtimeClientEvents {
  /** The online list (friends first). `recent` adds recent co-players. */
  'presence:list': (data: { recent?: boolean } | undefined, cb: (res: OnlineListPayload | null) => void) => void
  /** The public count right now (a tab that attached after the connect-time push). */
  'presence:count': (data: Record<string, never>, cb: (count: number | null) => void) => void
  /** Statuses of up to 100 players, as this viewer may see them. */
  'presence:query': (data: { userIds: number[] }, cb: (res: PresenceEntry[]) => void) => void
  /** This tab is in (or out of) a solo game. Versus status is derived on the server. */
  'presence:activity': (data: { solo: boolean }) => void
  /**
   * The tab left the app shell but kept its socket (RealtimeProvider
   * unmounted): it stops counting as online and gets no pop-ups.
   */
  'realtime:detach': () => void
  /** Back in the app shell: counts again, and gets what is still pending. */
  'realtime:attach': () => void
  'challenge:send': (data: { toUserId: number }, cb: (res: SendResult) => void) => void
  'challenge:respond': (data: { id: string; accept: boolean }, cb: (res: RespondResult) => void) => void
  'challenge:cancel': (data: { id: string }, cb: (res: RespondResult) => void) => void
  'invite:send': (data: { toUserId: number; roomCode: string }, cb: (res: SendResult) => void) => void
  'invite:respond': (data: { id: string; accept: boolean }, cb: (res: RespondResult) => void) => void
}

export interface RealtimeServerEvents {
  /** The public online count, throttled. */
  'presence:count': (count: number) => void
  /** Friends' presence changes, batched per tick. */
  'presence:update': (entries: PresenceEntry[]) => void
  'challenge:incoming': (data: ChallengeIncoming) => void
  'challenge:outgoing': (data: ChallengeOutgoing) => void
  'challenge:closed': (data: ChallengeClosed) => void
  'challenge:start': (data: ChallengeStart) => void
  'invite:incoming': (data: InviteIncoming) => void
  'invite:closed': (data: InviteClosed) => void
  'invite:answered': (data: InviteAnswered) => void
}

/** Notification.type values this layer writes (lib/notifications.ts lists them too). */
export const NOTIFICATION_DUEL_CHALLENGE = 'duel_challenge'
export const NOTIFICATION_PARTY_INVITE = 'party_invite'
