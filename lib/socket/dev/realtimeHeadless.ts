/**
 * Presence, duel challenges and party invites over real sockets, against an
 * in-process server (the same harness as powerUpsHeadless.ts and
 * modes/dev/headless.ts): session cookies signed with AUTH_SECRET for local
 * users 3, 6, 7 and 8, panoramas from the local table.
 *
 * Covers: friends see each other's status (online, w lobby with the code of a
 * public lobby, offline), showOnline off looks offline to everyone and drops
 * out of the list and the count; a challenge accepted opens a private
 * Pojedynek with both seated and both told to go to /versus?join=CODE (and
 * join_room then acks); decline; the 30 s timeout with its Notification;
 * cancel; one pending challenge per pair; the rate limit; invitePolicy
 * 'nobody' and 'friends'; a block either way; an invite into a lobby, its
 * accept (the inviter told only once the seat lands), and its end when the
 * room closes or starts; inviting from outside the room; accepting an invite
 * or sending a duel while the account plays a match, from any tab, and a
 * second tab's lobby seat given up rather than a second match; a tab
 * detached from the app shell reading offline and getting Notifications; a
 * fresh block stopping a challenge before any tick; a solo game reading
 * "w grze"; offline Notifications for both; a banned sender; no private
 * field in any payload.
 *
 * Send limits are reset at the start of each section (social.ts
 * resetSocialLimitsForTest); the rate-limit section checks them on its own.
 *
 * Writes to the DB, dev only: a Friendship row between users 3 and 6 (and a
 * 'blocked' one between 8 and 7 for one section), the Notifications it
 * causes, Room rows, and it flips showOnline, invitePolicy
 * and isBanned on these users for a section each. Everything it changed is
 * put back at the end (rows it made are deleted).
 *
 *   set -a; . ./.env.local; set +a; npx tsx lib/socket/dev/realtimeHeadless.ts
 */
import { createServer } from 'http'
import type { AddressInfo } from 'net'
import { io as connectClient, type Socket } from 'socket.io-client'
import { encode } from 'next-auth/jwt'
import { prisma } from '@/lib/prisma'
import { getSocketIO } from '@/lib/socket'
import { seatLimit } from '@/lib/versusModes'
import { panoramaSource } from '../panoramaPool'
import { rooms } from '../roomState'
import { presenceStore, setPresencePrivacy, invalidateRealtimeSocial } from '../presenceStore'
import { PRESENCE_TICK_MS } from '../presence'
import { pendingChallengeCount } from '../challenges'
import { pendingInviteCount } from '../invites'
import { resetSocialLimitsForTest } from '../social'
import { check, eq, failureCount } from '../modes/dev/fixtures'
import {
  CHALLENGE_TTL_MS,
  NOTIFICATION_DUEL_CHALLENGE,
  NOTIFICATION_PARTY_INVITE,
  type ChallengeClosed,
  type ChallengeIncoming,
  type ChallengeOutgoing,
  type ChallengeStart,
  type InviteAnswered,
  type InviteClosed,
  type InviteIncoming,
  type OnlineListPayload,
  type PresenceEntry,
  type RespondResult,
  type SendResult,
} from '../realtimeContract'

type Ev = { name: string; args: unknown[] }

class Client {
  readonly log: Ev[] = []
  private wake: Array<() => void> = []
  socket!: Socket
  constructor(readonly id: number, readonly username: string, readonly cookie: string) {}

  async connect(url: string): Promise<void> {
    this.socket = connectClient(url, {
      path: '/api/socket',
      transports: ['websocket'],
      extraHeaders: { cookie: this.cookie },
      reconnection: false,
      forceNew: true,
    })
    this.socket.onAny((name: string, ...args: unknown[]) => {
      this.log.push({ name, args })
      for (const w of this.wake.splice(0)) w()
    })
    await new Promise<void>((resolve, reject) => {
      this.socket.once('connect', () => resolve())
      this.socket.once('connect_error', (e) => reject(e))
    })
  }

  mark(): number {
    return this.log.length
  }

  async waitFor<T extends unknown[] = unknown[]>(name: string, since: number, pred: (...args: T) => boolean = () => true, timeoutMs = 15_000): Promise<T> {
    const deadline = Date.now() + timeoutMs
    for (;;) {
      for (let i = since; i < this.log.length; i++) {
        const e = this.log[i]
        if (e.name === name && pred(...(e.args as T))) return e.args as T
      }
      const left = deadline - Date.now()
      if (left <= 0) throw new Error(`${this.username}: no ${name} within ${timeoutMs} ms`)
      await new Promise<void>((resolve) => {
        const t = setTimeout(resolve, left)
        this.wake.push(() => { clearTimeout(t); resolve() })
      })
    }
  }

  events<T = unknown>(name: string, since = 0): T[] {
    return this.log.slice(since).filter((e) => e.name === name).map((e) => e.args[0] as T)
  }

  ack<T extends unknown[]>(event: string, ...args: unknown[]): Promise<T> {
    return new Promise((resolve) => this.socket.emit(event, ...args, (...r: unknown[]) => resolve(r as T)))
  }

  async list(recent = false): Promise<OnlineListPayload> {
    const [res] = await this.ack<[OnlineListPayload | null]>('presence:list', { recent })
    if (!res) throw new Error(`${this.username}: presence:list refused`)
    return res
  }

  async query(ids: number[]): Promise<PresenceEntry[]> {
    const [res] = await this.ack<[PresenceEntry[]]>('presence:query', { userIds: ids })
    return res
  }

  async challenge(toUserId: number): Promise<SendResult> {
    const [res] = await this.ack<[SendResult]>('challenge:send', { toUserId })
    return res
  }

  async invite(toUserId: number, roomCode: string): Promise<SendResult> {
    const [res] = await this.ack<[SendResult]>('invite:send', { toUserId, roomCode })
    return res
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const ticks = (n: number) => sleep(PRESENCE_TICK_MS * n + 300)

function section(name: string): () => void {
  // Each section starts with fresh send limits; the rate-limit section
  // checks them on its own.
  resetSocialLimitsForTest()
  const before = failureCount()
  const t0 = Date.now()
  console.log(`- ${name}`)
  return () => console.log(`  ${failureCount() === before ? 'ok' : 'FAIL'} (${Math.round((Date.now() - t0) / 1000)} s)`)
}

async function createRoom(host: Client, settings: Record<string, unknown>): Promise<string> {
  const [code, err] = await host.ack<[string | null, string?]>('create_room', settings)
  if (!code) throw new Error(`create_room: ${err}`)
  return code
}

async function leaveAll(clients: Client[]): Promise<void> {
  for (const c of clients) c.socket.emit('leave_room')
  await sleep(250)
}

const PRIVATE = ['email', 'passwordHash', 'emailVerifyCode', 'passwordResetToken', 'isBanned', 'invitePolicy', 'showOnline', 'seatToken']
const SOCIAL_EVENTS = ['presence:update', 'presence:count', 'challenge:incoming', 'challenge:outgoing', 'challenge:closed', 'challenge:start', 'invite:incoming', 'invite:closed', 'invite:answered']

function noPrivateFields(c: Client, label: string): void {
  for (const e of c.log) {
    if (!SOCIAL_EVENTS.includes(e.name)) continue
    const json = JSON.stringify(e.args)
    for (const k of PRIVATE) check(!json.includes(`"${k}"`), `${label}: ${e.name} carries no ${k}`)
  }
}

async function main(): Promise<void> {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET is not set: source .env.local first')
  const startedAt = new Date()

  const pool = (await prisma.panorama.findMany({ where: { NOT: { x: 0, y: 0 } }, select: { id: true } })).map((p) => p.id)
  if (pool.length < 4) throw new Error('need at least 4 panoramas in the local table')
  panoramaSource.pick = async (n, exclude) => pool.filter((id) => !exclude.includes(id)).slice(0, n)

  const server = createServer((_req, res) => { res.statusCode = 404; res.end() })
  const io = getSocketIO(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  // A = 3 and B = 6 are friends for this run; C = 7 and D = 8 are strangers.
  const ids = [3, 6, 7, 8]
  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, username: true, showOnline: true, invitePolicy: true, isBanned: true },
  })
  if (users.length !== ids.length) throw new Error('local users 3, 6, 7, 8 are needed')
  const original = new Map(users.map((u) => [u.id, u]))
  await prisma.user.updateMany({ where: { id: { in: ids } }, data: { showOnline: true, invitePolicy: 'friends', isBanned: false } })
  const existing = await prisma.friendship.findFirst({ where: { OR: [{ requesterId: 3, addresseeId: 6 }, { requesterId: 6, addresseeId: 3 }] } })
  const friendship = existing ?? await prisma.friendship.create({ data: { requesterId: 3, addresseeId: 6, status: 'accepted' } })
  if (existing && existing.status !== 'accepted') await prisma.friendship.update({ where: { id: existing.id }, data: { status: 'accepted' } })

  const clients = new Map<number, Client>()
  const blockRows: number[] = []
  const connect = async (id: number): Promise<Client> => {
    const u = original.get(id)!
    const token = await encode({ token: { id: String(u.id), sub: String(u.id), name: u.username }, secret, salt: 'authjs.session-token' })
    const c = new Client(u.id, u.username, `authjs.session-token=${token}`)
    await c.connect(url)
    clients.set(id, c)
    return c
  }
  const setPolicy = async (id: number, invitePolicy: 'everyone' | 'friends' | 'nobody') => {
    await prisma.user.update({ where: { id }, data: { invitePolicy } })
    setPresencePrivacy(id, { invitePolicy })
  }

  try {
    let a = await connect(3)
    let b = await connect(6)
    const c = await connect(7)
    const d = await connect(8)
    await ticks(2)

    /* ── Presence ─────────────────────────────────────────────────────── */
    {
      const done = section('presence: friends first, strangers listed, the count')
      const la = await a.list()
      eq(la.friends.map((r) => r.player.id), [6], 'A sees B among friends')
      eq(la.friends[0]?.status, 'online', 'B is online')
      check(la.others.some((r) => r.player.id === 7) && la.others.some((r) => r.player.id === 8), 'C and D are listed as other players')
      check(!la.others.some((r) => r.player.id === 3), 'A is not in its own list')
      check(la.count >= 4, `the count includes everyone (${la.count})`)
      const [asked] = await a.ack<[number | null]>('presence:count', {})
      eq(asked, la.count, 'presence:count answers the same number')
      eq(la.friends[0]?.canChallenge, true, 'a friend with the default policy can be challenged')
      eq(la.others.find((r) => r.player.id === 7)?.canChallenge, false, 'a stranger with "Znajomi" cannot')
      eq(la.myRoom, null, 'no lobby, no invite room')
      check(la.friends[0]?.player.username === b.username && 'cosmetics' in (la.friends[0]?.player ?? {}), 'rows carry the player card with cosmetics')
      done()
    }

    {
      const done = section('presence: showOnline off looks offline to everyone')
      const before = (await a.list()).count
      const m = a.mark()
      await prisma.user.update({ where: { id: 6 }, data: { showOnline: false } })
      setPresencePrivacy(6, { showOnline: false })
      const [upd] = await a.waitFor<[PresenceEntry[]]>('presence:update', m, (es) => es.some((e) => e.userId === 6))
      eq(upd.find((e) => e.userId === 6)?.status, 'offline', 'A (a friend) is told B went offline')
      const la = await a.list()
      eq(la.friends.length, 0, 'B is gone from A\'s friends')
      eq(la.count, before - 1, 'and from the count')
      const lc = await c.list()
      check(!lc.others.some((r) => r.player.id === 6), 'B is gone from a stranger\'s list')
      eq((await c.query([6]))[0]?.status, 'offline', 'a stranger\'s query reads offline')
      eq((await a.query([6]))[0]?.status, 'offline', 'a friend\'s query reads offline')
      const self = (await b.query([6]))[0]
      eq(self?.status, 'online', 'B still sees itself as online')

      const m2 = a.mark()
      await prisma.user.update({ where: { id: 6 }, data: { showOnline: true } })
      setPresencePrivacy(6, { showOnline: true })
      const [back] = await a.waitFor<[PresenceEntry[]]>('presence:update', m2, (es) => es.some((e) => e.userId === 6))
      eq(back.find((e) => e.userId === 6)?.status, 'online', 'back on: A is told B is online')
      done()
    }

    {
      const done = section('presence: w lobby, with the code to friends only')
      const m = b.mark()
      const code = await createRoom(a, { gamemode: 'standard', isPrivate: false })
      const [upd] = await b.waitFor<[PresenceEntry[]]>('presence:update', m, (es) => es.some((e) => e.userId === 3 && e.status === 'lobby'))
      eq(upd.find((e) => e.userId === 3)?.room, code, 'a friend gets the public lobby\'s code')
      const [cq] = await c.query([3])
      eq([cq.status, cq.room], ['lobby', null], 'a stranger sees "w lobby", no code')
      check(c.events('presence:update').every((es) => !(es as PresenceEntry[]).some((e) => e.userId === 3)), 'a stranger is never pushed A\'s changes')
      const la = await a.list()
      eq(la.myRoom, code, 'A can invite from its lobby')
      eq(la.friends[0]?.canInvite, true, 'B can be invited into it')
      await leaveAll([a])
      const m2 = b.mark()
      await b.waitFor<[PresenceEntry[]]>('presence:update', m2, (es) => es.some((e) => e.userId === 3 && e.status === 'online'))
      done()
    }

    /* ── Challenges ───────────────────────────────────────────────────── */
    {
      const done = section('challenge: accepted opens a private Pojedynek with both seated')
      const mb = b.mark(); const ma = a.mark()
      const sent = await a.challenge(6)
      check(sent.ok && sent.delivery === 'live', `the challenge goes out live (${JSON.stringify(sent)})`)
      const [inc] = await b.waitFor<[ChallengeIncoming]>('challenge:incoming', mb)
      eq(inc.from.id, 3, 'B is told who challenges')
      check(inc.expiresAt - inc.serverNow <= CHALLENGE_TTL_MS && inc.expiresAt - inc.serverNow > CHALLENGE_TTL_MS - 2000, 'with a 30 s deadline')
      const [out] = await a.waitFor<[ChallengeOutgoing]>('challenge:outgoing', ma)
      eq(out.to.id, 6, 'A sees "Czekam na odpowiedź"')
      const again = await a.challenge(6)
      eq(again.ok ? 'ok' : again.code, 'pending', 'one pending challenge per pair')
      const back = await b.challenge(3)
      eq(back.ok ? 'ok' : back.code, 'pending', 'and the other way too')

      const [res] = await b.ack<[RespondResult]>('challenge:respond', { id: inc.id, accept: true })
      check(res.ok && typeof res.roomCode === 'string', `accept acks the room (${JSON.stringify(res)})`)
      const code = res.ok ? res.roomCode! : ''
      const [startA] = await a.waitFor<[ChallengeStart]>('challenge:start', ma)
      const [startB] = await b.waitFor<[ChallengeStart]>('challenge:start', mb)
      eq([startA.roomCode, startB.roomCode], [code, code], 'both are sent to the same room')
      await a.waitFor<[ChallengeClosed]>('challenge:closed', ma, (x) => x.reason === 'accepted')
      const room = rooms.get(code)
      check(room !== undefined, 'the room exists')
      if (room) {
        const seated = [...room.players.values()].map((p) => p.userId).sort()
        eq(seated, [3, 6], 'both players are seated')
        eq([room.settings.gamemode, room.isPrivate, room.kind, seatLimit(room.settings), room.settings.powerUps], ['duel', true, 'custom', 2, true], 'private Pojedynek, custom-room power-ups')
        eq(room.hostUserId, 3, 'the challenger hosts')
        check([...room.players.values()].every((p) => !p.ready), 'nobody is ready yet')
      }
      check(a.events('seat_token', ma).some((s) => (s as { roomCode: string }).roomCode === code), 'A got its seat token')
      check(b.events('seat_token', mb).some((s) => (s as { roomCode: string }).roomCode === code), 'B got its seat token')
      // The existing join flow: /versus?join=CODE acks for a seated socket.
      const [ja] = await a.ack<[boolean, string?]>('join_room', { roomCode: code })
      const [jb] = await b.ack<[boolean, string?]>('join_room', { roomCode: code })
      eq([ja, jb], [true, true], 'join_room acks for both (the navigate path)')
      eq(rooms.get(code)?.players.size, 2, 'still exactly two seats')
      eq(pendingChallengeCount(), 0, 'nothing pending')
      await ticks(1)
      const [aq] = await b.query([3])
      eq([aq.status, aq.room], ['lobby', null], 'a private lobby: "w lobby", no code even for a friend')
      await leaveAll([a, b])
      done()
    }

    {
      const done = section('challenge: decline and cancel')
      let ma = a.mark(); let mb = b.mark()
      const sent = await a.challenge(6)
      check(sent.ok, 'sent')
      const [inc] = await b.waitFor<[ChallengeIncoming]>('challenge:incoming', mb)
      const [res] = await b.ack<[RespondResult]>('challenge:respond', { id: inc.id, accept: false })
      check(res.ok, 'decline acks')
      const [closed] = await a.waitFor<[ChallengeClosed]>('challenge:closed', ma, (x) => x.id === inc.id)
      eq(closed.reason, 'declined', 'A is told it was declined')
      check(typeof closed.message === 'string' && closed.message.includes('odrzuca'), `with Polish copy (${closed.message})`)

      ma = a.mark(); mb = b.mark()
      const s2 = await a.challenge(6)
      check(s2.ok, 'sent again')
      const [inc2] = await b.waitFor<[ChallengeIncoming]>('challenge:incoming', mb)
      const [wrong] = await c.ack<[RespondResult]>('challenge:respond', { id: inc2.id, accept: true })
      eq(wrong.ok ? 'ok' : wrong.code, 'not_yours', 'nobody else can answer it')
      const [cx] = await a.ack<[RespondResult]>('challenge:cancel', { id: inc2.id })
      check(cx.ok, 'cancel acks')
      const [cb] = await b.waitFor<[ChallengeClosed]>('challenge:closed', mb, (x) => x.id === inc2.id)
      eq(cb.reason, 'cancelled', 'B is told it was withdrawn')
      const [late] = await b.ack<[RespondResult]>('challenge:respond', { id: inc2.id, accept: true })
      eq(late.ok ? 'ok' : late.code, 'expired', 'too late to accept')
      eq(pendingChallengeCount(), 0, 'nothing pending')
      done()
    }

    {
      const done = section('challenge: invitePolicy nobody and friends, bad targets')
      await setPolicy(7, 'nobody')
      const r1 = await a.challenge(7)
      eq(r1.ok ? 'ok' : r1.code, 'policy_nobody', '"Nikt" refuses everyone')
      await setPolicy(7, 'friends')
      const r2 = await a.challenge(7)
      eq(r2.ok ? 'ok' : r2.code, 'policy_friends', '"Znajomi" refuses a stranger')
      check(!r2.ok && r2.error.length > 0, 'with a message')
      const r3 = await a.challenge(3)
      eq(r3.ok ? 'ok' : r3.code, 'self', 'nobody challenges themselves')
      const r4 = await a.challenge(999_999)
      eq(r4.ok ? 'ok' : r4.code, 'bad_target', 'an unknown id is refused')
      const [r5] = await a.ack<[SendResult]>('challenge:send', { toUserId: 'DROP TABLE' })
      eq(r5.ok ? 'ok' : r5.code, 'bad_target', 'junk is refused')
      done()
    }

    {
      const done = section('challenge: the rate limit (5 a minute)')
      await setPolicy(7, 'everyone')
      const codes: string[] = []
      for (let i = 0; i < 7; i++) {
        const r = await d.challenge(7)
        codes.push(r.ok ? 'ok' : r.code)
      }
      eq(codes, ['ok', 'pending', 'pending', 'pending', 'pending', 'rate_limited', 'rate_limited'], 'the sixth send in a minute is refused')
      const pending = d.events<ChallengeOutgoing>('challenge:outgoing').at(-1)
      if (pending) await d.ack<[RespondResult]>('challenge:cancel', { id: pending.id })
      await setPolicy(7, 'friends')
      done()
    }

    {
      const done = section('challenge: a banned sender gets nothing')
      // D's minute is used up, so C (a stranger) sends to B under "Wszyscy".
      await setPolicy(6, 'everyone')
      const r = await c.challenge(6)
      check(r.ok, 'C (not banned) may challenge B under "Wszyscy"')
      const pending = c.events<ChallengeOutgoing>('challenge:outgoing').at(-1)
      if (pending) await c.ack<[RespondResult]>('challenge:cancel', { id: pending.id })
      await prisma.user.update({ where: { id: 7 }, data: { isBanned: true } })
      const r2 = await c.challenge(6)
      eq(r2.ok ? 'ok' : r2.code, 'banned', 'once banned, C cannot')
      await prisma.user.update({ where: { id: 7 }, data: { isBanned: false } })
      await setPolicy(6, 'friends')
      done()
    }

    {
      const done = section('invite: into a lobby, accepted, and closed with the room')
      const code = await createRoom(a, { gamemode: 'standard', isPrivate: true, maxPlayers: 4 })
      const mb = b.mark(); const ma = a.mark()
      const sent = await a.invite(6, code)
      check(sent.ok && sent.delivery === 'live', `the invite goes out (${JSON.stringify(sent)})`)
      const [inc] = await b.waitFor<[InviteIncoming]>('invite:incoming', mb)
      eq([inc.from.id, inc.roomCode, inc.mode, inc.modeLabel], [3, code, 'standard', 'Klasyk'], 'B gets who, where and which mode')
      const dup = await a.invite(6, code)
      eq(dup.ok ? 'ok' : dup.code, 'pending', 'one invite per player per room')
      const notMine = await c.invite(6, code)
      eq(notMine.ok ? 'ok' : notMine.code, 'room', 'nobody invites into a room they are not in')
      const policy = await a.invite(7, code)
      eq(policy.ok ? 'ok' : policy.code, 'policy_friends', 'the same invitePolicy rules')
      await setPolicy(7, 'nobody')
      const nobody = await a.invite(7, code)
      eq(nobody.ok ? 'ok' : nobody.code, 'policy_nobody', '"Nikt" refuses invites too')

      const [res] = await b.ack<[RespondResult]>('invite:respond', { id: inc.id, accept: true })
      eq(res.ok ? res.roomCode : res.code, code, 'accept acks the room code')
      check(rooms.get(code)?.players.size === 1, 'accepting does not seat anybody by itself')
      await ticks(1)
      check(a.events('invite:answered', ma).length === 0, 'A is not told anything before the seat lands')
      const [joined] = await b.ack<[boolean, string?]>('join_room', { roomCode: code })
      check(joined, 'B joins through the normal join flow')
      const [ans] = await a.waitFor<[InviteAnswered]>('invite:answered', ma)
      eq([ans.to.id, ans.accepted], [6, true], 'A is told once B is really in the room')
      const already = await a.invite(6, code)
      eq(already.ok ? 'ok' : already.code, 'already_in_room', 'nobody already seated is invited')

      await setPolicy(7, 'everyone')
      const mc = c.mark()
      const toC = await a.invite(7, code)
      check(toC.ok, 'A invites C ("Wszyscy")')
      await c.waitFor<[InviteIncoming]>('invite:incoming', mc)
      await leaveAll([a, b])
      const [closed] = await c.waitFor<[InviteClosed]>('invite:closed', mc)
      eq(closed.reason, 'room_closed', 'the invite ends when the room closes')
      eq(pendingInviteCount(), 0, 'nothing pending')
      await setPolicy(7, 'friends')
      done()
    }

    {
      const done = section('invite: ends when the match starts')
      await setPolicy(7, 'everyone')
      const code = await createRoom(a, { gamemode: 'standard', isPrivate: true, maxPlayers: 4, rounds: 1 })
      await b.ack<[boolean]>('join_room', { roomCode: code })
      const mc = c.mark()
      const s = await a.invite(7, code)
      check(s.ok, 'A invites C')
      await c.waitFor<[InviteIncoming]>('invite:incoming', mc)
      a.socket.emit('set_ready', true)
      b.socket.emit('set_ready', true)
      const [closed] = await c.waitFor<[InviteClosed]>('invite:closed', mc, () => true, 20_000)
      eq(closed.reason, 'room_started', 'the invite ends when the room starts')
      await ticks(1)
      const [st] = await c.query([3])
      eq(st.status, 'game', 'a seat in a running match is "w grze"')
      const r = await a.challenge(6)
      eq(r.ok ? 'ok' : r.code, 'in_match', 'nobody challenges from inside a match')
      const mb = b.mark()
      await leaveAll([a, b])
      await b.waitFor<[PresenceEntry[]]>('presence:update', mb, (es) => es.some((e) => e.userId === 3 && e.status === 'online'))
      await setPolicy(7, 'friends')
      done()
    }

    {
      const done = section('invite: accepting mid-match is refused, from any tab')
      await setPolicy(7, 'everyone')
      // C invites B into a lobby while A and B play a match together.
      const match = await createRoom(a, { gamemode: 'standard', isPrivate: true, maxPlayers: 4, rounds: 3 })
      await b.ack<[boolean]>('join_room', { roomCode: match })
      const lobby = await createRoom(c, { gamemode: 'standard', isPrivate: true, maxPlayers: 4 })
      await setPolicy(6, 'everyone')
      const mb = b.mark()
      const s1 = await c.invite(6, lobby)
      check(s1.ok, 'C invites B')
      const [inc] = await b.waitFor<[InviteIncoming]>('invite:incoming', mb)
      a.socket.emit('set_ready', true)
      b.socket.emit('set_ready', true)
      for (let i = 0; i < 100 && rooms.get(match)?.status === 'lobby'; i++) await sleep(250)
      eq(rooms.get(match)?.status, 'playing', 'the match runs')
      const [r1] = await b.ack<[RespondResult]>('invite:respond', { id: inc.id, accept: true })
      eq(r1.ok ? 'ok' : r1.code, 'in_match', 'B cannot take the invite mid-match')
      // A second tab of B, not seated anywhere, is refused just the same.
      const b2 = await connect(6)
      const [r2] = await b2.ack<[RespondResult]>('invite:respond', { id: inc.id, accept: true })
      eq(r2.ok ? 'ok' : r2.code, 'in_match', 'nor from another tab of the same account')
      const ch = await b2.challenge(3)
      eq(ch.ok ? 'ok' : ch.code, 'in_match', 'and that tab cannot send a duel either')
      check([...(rooms.get(match)?.players.values() ?? [])].some((p) => p.userId === 6), 'B keeps the match seat')
      b2.socket.disconnect()
      clients.set(6, b)
      await leaveAll([a, b, c])
      await setPolicy(6, 'friends')
      await setPolicy(7, 'friends')
      done()
    }

    {
      const done = section('two tabs: a lobby seat from a second tab gives way to the match')
      const match = await createRoom(a, { gamemode: 'standard', isPrivate: true, maxPlayers: 4, rounds: 3 })
      await b.ack<[boolean]>('join_room', { roomCode: match })
      const lobby = await createRoom(c, { gamemode: 'standard', isPrivate: true, maxPlayers: 4 })
      // A second tab of B sits in C's lobby while no match runs yet.
      const b2 = await connect(6)
      const [joined] = await b2.ack<[boolean, string?]>('join_room', { roomCode: lobby })
      check(joined, 'the second tab takes a lobby seat (no match running yet)')
      a.socket.emit('set_ready', true)
      b.socket.emit('set_ready', true)
      for (let i = 0; i < 100 && rooms.get(match)?.status === 'lobby'; i++) await sleep(250)
      eq(rooms.get(match)?.status, 'playing', 'the first tab\'s match runs')
      // C's lobby gets ready: the second tab's seat is given up instead of
      // starting a second match for the same account.
      const m = b2.mark()
      c.socket.emit('set_ready', true)
      b2.socket.emit('set_ready', true)
      const [why] = await b2.waitFor<[string]>('seat_released', m, () => true, 20_000)
      check(/innej karcie/.test(why), `the second tab is told why (${why})`)
      eq(rooms.get(lobby)?.status, 'lobby', 'C\'s lobby does not start')
      check(![...(rooms.get(lobby)?.players.values() ?? [])].some((p) => p.userId === 6), 'and holds no seat of B')
      const [again, againErr] = await b2.ack<[boolean, string?]>('join_room', { roomCode: lobby })
      check(!again && /drugiej karcie/.test(againErr ?? ''), `joining a lobby from the second tab is refused (${againErr})`)
      const [made, madeErr] = await b2.ack<[string | null, string?]>('create_room', { gamemode: 'standard', isPrivate: true, maxPlayers: 4 })
      check(!made && /drugiej karcie/.test(madeErr ?? ''), `so is opening one (${madeErr})`)
      check([...(rooms.get(match)?.players.values() ?? [])].some((p) => p.userId === 6), 'B keeps the match seat')
      b2.socket.disconnect()
      clients.set(6, b)
      await leaveAll([a, b, c])
      done()
    }

    {
      const done = section('detach: a tab off the app shell reads offline and gets Notifications')
      const m = a.mark()
      b.socket.emit('realtime:detach')
      await a.waitFor<[PresenceEntry[]]>('presence:update', m, (es) => es.some((e) => e.userId === 6 && e.status === 'offline'), 20_000)
      eq((await a.query([6]))[0]?.status, 'offline', 'a friend reads B offline')
      const mb = b.mark()
      const sent = await a.challenge(6)
      check(sent.ok && sent.delivery === 'notified', `a challenge becomes a Notification (${JSON.stringify(sent)})`)
      await sleep(300)
      eq(b.events('challenge:incoming', mb).length, 0, 'the detached tab gets no pop-up')
      const m2 = a.mark()
      b.socket.emit('realtime:attach')
      await a.waitFor<[PresenceEntry[]]>('presence:update', m2, (es) => es.some((e) => e.userId === 6 && e.status === 'online'))
      eq((await a.query([6]))[0]?.status, 'online', 'attached again, B is online')
      done()
    }

    {
      const done = section('block: stops a challenge at once, before any tick')
      const row = await prisma.friendship.create({ data: { requesterId: 6, addresseeId: 3, status: 'blocked' } })
      blockRows.push(row.id)
      // No invalidate, no tick: the gate reads the pair from the database.
      const r = await a.challenge(6)
      eq(r.ok ? 'ok' : r.code, 'blocked', 'a fresh block refuses the next challenge')
      check(!r.ok && r.error.includes('wyzwać'), `with challenge copy (${r.ok ? '' : r.error})`)
      await prisma.friendship.delete({ where: { id: row.id } })
      blockRows.splice(blockRows.indexOf(row.id), 1)
      invalidateRealtimeSocial([3, 6])
      await ticks(1)
      done()
    }

    {
      const done = section('solo: a tab in a solo game reads "w grze"')
      const m = b.mark()
      a.socket.emit('presence:activity', { solo: true })
      await b.waitFor<[PresenceEntry[]]>('presence:update', m, (es) => es.some((e) => e.userId === 3 && e.status === 'game'))
      a.socket.emit('presence:activity', { solo: false })
      await b.waitFor<[PresenceEntry[]]>('presence:update', m, (es) => es.some((e) => e.userId === 3 && e.status === 'online'))
      done()
    }

    {
      const done = section('challenge: the 30 s timeout notifies the target')
      const ma = a.mark(); const mb = b.mark()
      const sent = await a.challenge(6)
      check(sent.ok, 'sent')
      const [inc] = await b.waitFor<[ChallengeIncoming]>('challenge:incoming', mb)
      const [closed] = await a.waitFor<[ChallengeClosed]>('challenge:closed', ma, (x) => x.id === inc.id, CHALLENGE_TTL_MS + 5000)
      eq(closed.reason, 'timeout', 'A is told B did not answer')
      check(typeof closed.message === 'string' && closed.message.length > 0, `with Polish copy (${closed.message})`)
      await b.waitFor<[ChallengeClosed]>('challenge:closed', mb, (x) => x.id === inc.id)
      await sleep(300)
      const note = await prisma.notification.findFirst({
        where: { userId: 6, type: NOTIFICATION_DUEL_CHALLENGE, createdAt: { gte: startedAt } },
        orderBy: { createdAt: 'desc' },
      })
      check(note !== null, 'B has a notification')
      eq([note?.actorId, note?.link, note?.title], [3, `/profile/${encodeURIComponent(a.username)}`, `${inc.from.displayName} wyzwał cię na pojedynek`], 'actor, link back to the challenger, the copy')
      done()
    }

    {
      const done = section('offline: a notification instead of a pop-up')
      b.socket.disconnect()
      clients.delete(6)
      await sleep(200)
      const before = await prisma.notification.count({ where: { userId: 6, createdAt: { gte: startedAt } } })
      const r = await a.challenge(6)
      check(r.ok && r.delivery === 'notified', `an offline target is notified (${JSON.stringify(r)})`)
      const code = await createRoom(a, { gamemode: 'blitz', isPrivate: true })
      const inv = await a.invite(6, code)
      check(inv.ok && inv.delivery === 'notified', 'an offline invite too')
      const notes = await prisma.notification.findMany({ where: { userId: 6, createdAt: { gte: startedAt } }, orderBy: { id: 'asc' } })
      // The timeout above already notified B about A's challenge: inside 10 min
      // it is not written again, so only the invite adds one.
      eq(notes.length - before, 1, 'one new notification, for the invite')
      const party = notes.find((n) => n.type === NOTIFICATION_PARTY_INVITE)
      eq([party?.actorId, party?.link], [3, `/versus?join=${code}`], 'the invite notification links to the room')
      await leaveAll([a])

      // A hidden player who is offline: the sender cannot tell.
      await prisma.user.update({ where: { id: 6 }, data: { showOnline: false } })
      await setPolicy(6, 'everyone')
      const hidden2 = await c.challenge(6)
      check(hidden2.ok && hidden2.delivery === 'live', `a hidden offline player reads like an online one (${JSON.stringify(hidden2)})`)
      const pending = c.events<ChallengeOutgoing>('challenge:outgoing').at(-1)
      if (pending) await c.ack<[RespondResult]>('challenge:cancel', { id: pending.id })
      await prisma.user.update({ where: { id: 6 }, data: { showOnline: true } })
      await setPolicy(6, 'friends')
      b = await connect(6)
      done()
    }

    {
      const done = section('presence: friends learn about a new friendship on invalidate')
      const m = a.mark()
      await prisma.friendship.delete({ where: { id: friendship.id } })
      invalidateRealtimeSocial([3, 6])
      const [gone] = await a.waitFor<[PresenceEntry[]]>('presence:update', m, (es) => es.some((e) => e.userId === 6 && e.status === 'offline'))
      check(gone.length > 0, 'an ex-friend reads offline to A')
      const la = await a.list()
      eq(la.friends.length, 0, 'B is no longer among A\'s friends')
      check(la.others.some((r) => r.player.id === 6), 'B is still listed as another player')
      const again = await prisma.friendship.create({ data: { requesterId: 3, addresseeId: 6, status: 'accepted' } })
      friendship.id = again.id
      invalidateRealtimeSocial([3, 6])
      await ticks(1)
      eq((await a.list()).friends.map((r) => r.player.id), [6], 'friends again')
      done()
    }

    {
      const done = section('blocks: either way, no list, no challenge, no invite')
      await setPolicy(8, 'everyone')
      await setPolicy(7, 'everyone')
      const row = await prisma.friendship.create({ data: { requesterId: 8, addresseeId: 7, status: 'blocked' } })
      blockRows.push(row.id)
      invalidateRealtimeSocial([7, 8])
      await ticks(1)
      const r1 = await c.challenge(8)
      eq(r1.ok ? 'ok' : r1.code, 'blocked', 'the blocked side cannot challenge')
      const r2 = await d.challenge(7)
      eq(r2.ok ? 'ok' : r2.code, 'blocked', 'nor the side that blocked')
      check(!(await c.list()).others.some((r) => r.player.id === 8), 'the blocker is not on the blocked player\'s list')
      check(!(await d.list()).others.some((r) => r.player.id === 7), 'and the other way round')
      eq((await c.query([8]))[0]?.status, 'offline', 'a query reads offline')
      const code = await createRoom(d, { gamemode: 'standard', isPrivate: true })
      const r3 = await d.invite(7, code)
      eq(r3.ok ? 'ok' : r3.code, 'blocked', 'no invite across a block')
      await leaveAll([d])
      await prisma.friendship.delete({ where: { id: row.id } })
      blockRows.length = 0
      invalidateRealtimeSocial([7, 8])
      await setPolicy(8, 'friends')
      await setPolicy(7, 'friends')
      done()
    }

    {
      const done = section('a reload does not flicker')
      const m = b.mark()
      a.socket.disconnect()
      a = await connect(3)
      await ticks(2)
      check(!b.events<PresenceEntry[]>('presence:update', m).some((es) => es.some((e) => e.userId === 3 && e.status === 'offline')), 'B never saw A go offline')
      check(presenceStore().users.get(3)?.sockets.size === 1, 'A has one live tab')
      done()
    }

    {
      const done = section('no private field in any social payload')
      for (const x of clients.values()) noPrivateFields(x, x.username)
      done()
    }
  } finally {
    for (const x of clients.values()) x.socket.disconnect()
    for (const [id, u] of original) {
      await prisma.user.update({ where: { id }, data: { showOnline: u.showOnline, invitePolicy: u.invitePolicy, isBanned: u.isBanned } }).catch(() => {})
    }
    if (blockRows.length > 0) await prisma.friendship.deleteMany({ where: { id: { in: blockRows } } }).catch(() => {})
    if (!existing) await prisma.friendship.deleteMany({ where: { OR: [{ requesterId: 3, addresseeId: 6 }, { requesterId: 6, addresseeId: 3 }] } }).catch(() => {})
    await prisma.notification.deleteMany({
      where: { userId: { in: ids }, type: { in: [NOTIFICATION_DUEL_CHALLENGE, NOTIFICATION_PARTY_INVITE] }, createdAt: { gte: startedAt } },
    }).catch(() => {})
    io?.close()
    server.close()
  }
}

const t0 = Date.now()
main()
  .catch((e) => {
    console.error(e)
    check(false, 'headless run threw')
  })
  .finally(async () => {
    await prisma.$disconnect().catch(() => {})
    const n = failureCount()
    console.log(n > 0 ? `realtimeHeadless: ${n} failures` : `realtimeHeadless: OK in ${Math.round((Date.now() - t0) / 1000)} s`)
    process.exit(n > 0 ? 1 : 0)
  })
