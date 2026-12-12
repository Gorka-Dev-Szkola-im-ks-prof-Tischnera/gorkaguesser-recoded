import { prisma } from '@/lib/prisma'
import { checkRateLimit, createRateLimitStore, refundRateLimit, type RateLimitStore } from '@/lib/rateLimit'
import { presenceStore } from './presenceStore'
import { isInvitePolicy, SEND_LIMITS, type InvitePolicy, type Refusal, type RefusalCode } from './realtimeContract'

/**
 * The rules every challenge and invite goes through, on the server, before
 * anything reaches the target: rate limits, blocks, "Kto może mnie
 * zapraszać", banned accounts. Shared by challenges.ts and invites.ts.
 */

export function refuse(code: RefusalCode, error: string): Refusal {
  return { ok: false, code, error }
}

/** A positive int id from the wire, else null. */
export function wireUserId(raw: unknown): number | null {
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d{1,10}$/.test(raw) ? Number(raw) : NaN
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

/** A server-minted id from the wire (challenge or invite), else null. */
export function wireId(raw: unknown): string | null {
  return typeof raw === 'string' && /^[a-f0-9]{16,40}$/.test(raw) ? raw : null
}

export function pairKey(a: number, b: number): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`
}

/* ── Rate limits ──────────────────────────────────────────────────────────── */

const limitStore: RateLimitStore = createRateLimitStore()

/**
 * One fixed-window bucket per (account, event). Every realtime event goes
 * through one, so a script cannot spin the list or the query either.
 */
export function allow(userId: number, event: string, limit: number, windowMs: number): boolean {
  return checkRateLimit(limitStore, `${event}:${userId}`, limit, windowMs)
}

/** The send limits: per minute and per hour, both must pass. */
export function allowSend(userId: number, kind: keyof typeof SEND_LIMITS): boolean {
  const l = SEND_LIMITS[kind]
  if (!allow(userId, `${kind}:m`, l.perMinute, 60_000)) return false
  if (allow(userId, `${kind}:h`, l.perHour, 60 * 60_000)) return true
  // Refused by the hour: the minute slot it took is given back.
  refundRateLimit(limitStore, `${kind}:m:${userId}`)
  return false
}

/** For the headless test only: a fresh minute and hour for every account. */
export function resetSocialLimitsForTest(): void {
  limitStore.clear()
}

/* ── Friends and blocks ───────────────────────────────────────────────────── */

interface FriendRow { requesterId: number; addresseeId: number; status: string }

/**
 * Friends and blocks for these connected players, in one query, written
 * into the presence store. Called by the presence tick for the batch that
 * connected (or was invalidated) since the last tick.
 */
export async function loadSocial(userIds: number[]): Promise<void> {
  const s = presenceStore()
  const ids = userIds.filter((id) => s.users.has(id))
  if (ids.length === 0) return
  const rows: FriendRow[] = await prisma.friendship.findMany({
    where: {
      status: { in: ['accepted', 'blocked'] },
      OR: [{ requesterId: { in: ids } }, { addresseeId: { in: ids } }],
    },
    select: { requesterId: true, addresseeId: true, status: true },
  })
  const now = Date.now()
  const fresh = new Map<number, { friends: Set<number>; blocked: Set<number> }>()
  for (const id of ids) fresh.set(id, { friends: new Set(), blocked: new Set() })
  for (const r of rows) {
    for (const [me, other] of [[r.requesterId, r.addresseeId], [r.addresseeId, r.requesterId]] as const) {
      const f = fresh.get(me)
      if (!f) continue
      if (r.status === 'accepted') f.friends.add(other)
      else f.blocked.add(other)
    }
  }
  for (const [id, f] of fresh) {
    const u = s.users.get(id)
    if (!u) continue
    // A block outranks a friendship row the other way.
    for (const b of f.blocked) f.friends.delete(b)
    u.friends = f.friends
    u.blocked = f.blocked
    u.socialAt = now
  }
}

export interface Relation {
  friends: boolean
  blocked: boolean
}

/**
 * How two accounts relate, read from the database: the pair's rows (at most
 * three, on the Friendship unique and addressee indexes). Challenges and
 * invites gate on this, so a block or an unfriend stops them at once instead
 * of after the next presence tick.
 */
export async function relationFromDb(a: number, b: number): Promise<Relation> {
  const rows: FriendRow[] = await prisma.friendship.findMany({
    where: { OR: [{ requesterId: a, addresseeId: b }, { requesterId: b, addresseeId: a }] },
    select: { requesterId: true, addresseeId: true, status: true },
  })
  const blocked = rows.some((r) => r.status === 'blocked')
  return { blocked, friends: !blocked && rows.some((r) => r.status === 'accepted') }
}

export type SendKind = 'challenge' | 'invite'

/** Does `policy` let a sender with this relation through? */
export function policyRefusal(policy: InvitePolicy, rel: Relation, name: string, kind: SendKind): Refusal | null {
  if (rel.blocked) return refuse('blocked', kind === 'challenge' ? 'Nie możesz wyzwać tego gracza.' : 'Nie możesz zaprosić tego gracza.')
  if (policy === 'nobody') return refuse('policy_nobody', `${name} nie przyjmuje wyzwań ani zaproszeń.`)
  if (policy === 'friends' && !rel.friends) return refuse('policy_friends', `${name} przyjmuje wyzwania i zaproszenia tylko od znajomych.`)
  return null
}

/** The same check without the copy, for the list's buttons. */
export function policyAllows(policy: InvitePolicy, rel: Relation): boolean {
  if (rel.blocked || policy === 'nobody') return false
  return policy === 'everyone' || rel.friends
}

export interface Party {
  id: number
  username: string
  displayName: string
  isBanned: boolean
  showOnline: boolean
  invitePolicy: InvitePolicy
}

/**
 * Sender and target, re-read from the database in one query: a ban or a
 * changed switch lands at once, not at the next handshake.
 */
export async function loadParties(fromId: number, toId: number): Promise<{ from: Party | null; to: Party | null }> {
  const rows = await prisma.user.findMany({
    where: { id: { in: [fromId, toId] } },
    select: { id: true, username: true, displayName: true, isBanned: true, showOnline: true, invitePolicy: true },
  })
  const pick = (id: number): Party | null => {
    const r = rows.find((x) => x.id === id)
    if (!r) return null
    return {
      id: r.id,
      username: r.username,
      displayName: r.displayName || r.username,
      isBanned: r.isBanned,
      showOnline: r.showOnline,
      invitePolicy: isInvitePolicy(r.invitePolicy) ? r.invitePolicy : 'friends',
    }
  }
  return { from: pick(fromId), to: pick(toId) }
}

/**
 * The common gate for a challenge or an invite: both accounts exist and are
 * not banned, nobody blocked anybody, and the target's policy allows it.
 * Returns the parties on success.
 */
export async function gateSend(fromId: number, toId: number, kind: SendKind): Promise<{ from: Party; to: Party; rel: Relation } | Refusal> {
  const [{ from, to }, rel] = await Promise.all([loadParties(fromId, toId), relationFromDb(fromId, toId)])
  if (!from || from.isBanned) {
    return refuse('banned', kind === 'challenge' ? 'Twoje konto nie może teraz wysyłać wyzwań.' : 'Twoje konto nie może teraz wysyłać zaproszeń.')
  }
  if (!to || to.isBanned) return refuse('bad_target', 'Nie ma takiego gracza.')
  const policy = policyRefusal(to.invitePolicy, rel, to.displayName, kind)
  if (policy) return policy
  return { from, to, rel }
}
