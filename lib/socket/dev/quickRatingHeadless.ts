/**
 * The quick match rating against a real database and real sockets: every way a
 * match from the queue can end, and that each match moves both ratings once.
 *
 * First the settling alone, many times in parallel. Then real matches on an
 * in-process server, all at the same time on their own accounts, in real time
 * (the 45 s reconnect grace decides how long it takes, about 80 s).
 *
 * Makes the accounts rating-1, rating-2, ... if they are missing and puts their
 * ratings back to the start at the beginning. Writes what a real match writes
 * (payouts to those accounts, Room rows). Panoramas come from a fixture. Local
 * databases only.
 *
 *   set -a; . ./.env.local; set +a; npx tsx lib/socket/dev/quickRatingHeadless.ts
 */
import { randomBytes } from 'crypto'
import { createServer } from 'http'
import type { AddressInfo } from 'net'
import { Client as PgClient } from 'pg'
import { io as connectClient, type Socket } from 'socket.io-client'
import { encode } from 'next-auth/jwt'
import { prisma } from '@/lib/prisma'
import { drainSockets, getSocketIO } from '@/lib/socket'
import { QUICK_RATING_START } from '@/lib/versusRating'
import type { QuickMatchMode } from '@/lib/versusTypes'
import { check, eq, failureCount, room, seat, settingsFor } from '../modes/dev/fixtures'
import { setIO, type VersusServerSocket } from '../io'
import { panoramaSource } from '../panoramaPool'
import { cleanupPlayer, SEAT_GRACE_MS } from '../playerCleanup'
import {
  newQuickRated,
  pendingQuickRatings,
  quickRatedStarted,
  quickRatedStarting,
  settleQuickByScore,
  writeQuickRating,
  type QuickResult,
} from '../quickRating'
import { rooms } from '../roomState'
import { resolveRound } from '../roundLifecycle'
import type { RoomData } from '../types'

const PANO = { x: 1000, y: 1000, floor: 3, validFloors: '[]' }
/** A panorama id that does not load. */
const BROKEN = -1
panoramaSource.pick = async (n) => Array.from({ length: n }, (_, i) => i + 1)
panoramaSource.load = async (id) => (id === BROKEN ? null : { id, ...PANO })

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
async function until(what: string, ok: () => boolean, timeoutMs = 60_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (!ok()) {
    if (Date.now() > deadline) throw new Error(`timed out: ${what}`)
    await sleep(20)
  }
}
const written = () => until('ratings written', () => pendingQuickRatings() === 0, 20_000)

/* ── Accounts ────────────────────────────────────────────────────────── */

interface Account { id: number; username: string }
const accounts: Account[] = []

async function makeAccounts(n: number): Promise<void> {
  for (let i = 1; i <= n; i++) {
    const username = `rating-${i}`
    accounts.push(await prisma.user.upsert({
      where: { username },
      create: { username, email: `${username}@example.com`, passwordHash: 'x' },
      update: { quickRating: QUICK_RATING_START, quickRatedMatches: 0 },
      select: { id: true, username: true },
    }))
  }
  const ids = accounts.map((a) => a.id)
  await prisma.quickRatedMatch.deleteMany({ where: { OR: [{ playerAId: { in: ids } }, { playerBId: { in: ids } }] } })
}
let taken = 0
/** The next `n` accounts nobody uses yet, lower id first. */
function fresh(n: number): Account[] {
  const out = accounts.slice(taken, taken + n).sort((a, b) => a.id - b.id)
  taken += n
  if (out.length < n) throw new Error('not enough accounts')
  return out
}
async function ratingsOf(...who: Account[]): Promise<number[]> {
  const rows = await prisma.user.findMany({ where: { id: { in: who.map((w) => w.id) } }, select: { id: true, quickRating: true } })
  return who.map((w) => rows.find((r) => r.id === w.id)!.quickRating)
}
const ref = () => randomBytes(16).toString('hex')

/* ── Settling, without a server ──────────────────────────────────────── */

async function settling(): Promise<void> {
  console.log('- settling in parallel')
  {
    const [a, b] = fresh(2)
    const match = { matchRef: ref(), pair: [a.id, b.id] as [number, number], result: 'a_won' as const, gamemode: 'standard', roomCode: 'T1' }
    const wins = await Promise.all(Array.from({ length: 20 }, () => writeQuickRating(match)))
    eq(wins.filter(Boolean).length, 1, 'one of 20 settles of one match counts')
    eq(await ratingsOf(a, b), [1016, 988], 'and moves both once')
    eq(await prisma.quickRatedMatch.count({ where: { matchRef: match.matchRef } }), 1, 'one row')
  }
  {
    // One player in 12 matches that all end now, plus matches between the others.
    const [p, ...others] = fresh(7)
    const jobs: Promise<boolean>[] = []
    for (let i = 0; i < 12; i++) {
      const o = others[i % others.length]
      jobs.push(writeQuickRating({ matchRef: ref(), pair: [p.id, o.id], result: i % 3 === 0 ? 'b_won' : 'a_won', gamemode: 'blitz', roomCode: 'T2' }))
      const [x, y] = [others[i % 6], others[(i + 1) % 6]].sort((m, n) => m.id - n.id)
      jobs.push(writeQuickRating({ matchRef: ref(), pair: [x.id, y.id], result: 'a_won', gamemode: 'blitz', roomCode: 'T2' }))
    }
    eq((await Promise.all(jobs)).filter(Boolean).length, 24, 'no match is lost and nothing deadlocks')
  }
  {
    const [a, b] = fresh(2)
    const base = { result: 'a_won' as const, gamemode: 'standard', roomCode: 'T3' }
    eq(await writeQuickRating({ ...base, matchRef: ref(), pair: [a.id, a.id] }), false, 'one account against itself is not written')
    eq(await writeQuickRating({ ...base, matchRef: ref(), pair: [a.id, 2_000_000_000] }), false, 'nor a match with an account that is gone')
    eq(await ratingsOf(a, b), [1000, 1000], 'and nobody moved')
    const self = prisma.quickRatedMatch.create({ data: {
      matchRef: ref(), playerAId: a.id, playerBId: a.id, ratingABefore: 1, ratingAAfter: 1, ratingBBefore: 1, ratingBAfter: 1,
      result: 'draw', gamemode: 'standard', roomCode: 'T3',
    } })
    check(await self.then(() => false, () => true), 'the table refuses it as well')
  }

  console.log('- the last round and a leave at the same moment')
  {
    // The real resolveRound and cleanupPlayer, with a server that says nothing.
    const quiet = { sockets: { sockets: new Map<string, object>() }, to: () => ({ emit: () => {} }) }
    setIO(quiet as unknown as VersusServerSocket)
    const lastRound = (a: Account, b: Account): RoomData => {
      const r = room(settingsFor('standard', { maxPlayers: 2, rounds: 1 }), [seat(a.username, { userId: a.id }), seat(b.username, { userId: b.id })], 1)
      for (const p of r.players.values()) quiet.sockets.sockets.set(p.socketId, {})
      r.code = `Q${a.id}`
      r.kind = 'quick'
      r.quickRated = newQuickRated(b.id, a.id)
      quickRatedStarting(r)
      quickRatedStarted(r)
      r.currentRound = 1
      seatOf(r, a).guess = { x: PANO.x, y: PANO.y, floor: PANO.floor, submittedAt: Date.now() }
      rooms.set(r.code, r)
      return r
    }
    const seatOf = (r: RoomData, who: Account) => Array.from(r.players.values()).find((p) => p.userId === who.id)!

    const [a, b] = fresh(2)
    const scored = lastRound(a, b)
    await resolveRound(scored, scored.code)
    cleanupPlayer(seatOf(scored, a).socketId, scored.code)
    settleQuickByScore(scored)
    cleanupPlayer(seatOf(scored, b).socketId, scored.code)
    await written()
    eq(await resultsIn(scored.code), ['a_won'], 'scored first: the winner may leave, then the other one, it stays a win')
    eq(await ratingsOf(a, b), [1016, 988], 'once')

    const [c, d] = fresh(2)
    const left = lastRound(c, d)
    const resolving = resolveRound(left, left.code)
    cleanupPlayer(seatOf(left, c).socketId, left.code)
    await resolving
    settleQuickByScore(left)
    await written()
    eq(await resultsIn(left.code), ['a_left'], 'left first: a loss, and the score does not come after it')
    eq(await ratingsOf(c, d), [988, 1016], 'once')
    for (const code of [scored.code, left.code]) {
      clearTimeout(rooms.get(code)?.resolveTimer)
      rooms.delete(code)
    }
    setIO(null as unknown as VersusServerSocket)
  }

  console.log('- a database that is stuck for 7 s')
  {
    const [a, b] = fresh(2)
    const other = new PgClient({ connectionString: process.env.DATABASE_URL })
    await other.connect()
    await other.query('BEGIN')
    await other.query('UPDATE "User" SET coins = coins WHERE id = $1', [a.id])
    const r = room(settingsFor('blitz'), [seat(a.username, { userId: a.id }), seat(b.username, { userId: b.id, score: 5 })])
    r.code = `STUCK${a.id}`
    r.quickRated = newQuickRated(a.id, b.id)
    quickRatedStarting(r)
    quickRatedStarted(r)
    settleQuickByScore(r)
    await sleep(7_000)
    eq(pendingQuickRatings(), 1, 'the result is still on its way')
    await other.query('COMMIT')
    await other.end()
    await written()
    eq(await resultsIn(r.code), ['b_won'], 'and is written once the database answers')
  }
}

async function resultsIn(roomCode: string): Promise<string[]> {
  const rows = await prisma.quickRatedMatch.findMany({ where: { roomCode, createdAt: { gte: startedAt } }, orderBy: { id: 'asc' }, select: { result: true } })
  return rows.map((r) => r.result)
}

/* ── Real matches ────────────────────────────────────────────────────── */

class Client {
  readonly log: { name: string; args: unknown[] }[] = []
  socket!: Socket
  constructor(readonly account: Account, private readonly url: string, private readonly cookie: string) {}

  get username(): string { return this.account.username }

  async connect(): Promise<this> {
    this.socket = connectClient(this.url, {
      path: '/api/socket', transports: ['websocket'], extraHeaders: { cookie: this.cookie }, reconnection: false, forceNew: true,
    })
    this.socket.onAny((name: string, ...args: unknown[]) => { this.log.push({ name, args }) })
    await new Promise<void>((resolve, reject) => {
      this.socket.once('connect', () => resolve())
      this.socket.once('connect_error', reject)
    })
    return this
  }
  count(name: string): number { return this.log.filter((e) => e.name === name).length }
  last<T>(name: string): T | undefined { return this.log.filter((e) => e.name === name).at(-1)?.args[0] as T | undefined }
  ack<T extends unknown[]>(event: string, ...args: unknown[]): Promise<T> {
    return new Promise((resolve) => this.socket.emit(event, ...args, (...r: unknown[]) => resolve(r as T)))
  }
  shoot(dx: number): void {
    this.socket.emit('submit_guess', { guessedX: PANO.x + dx, guessedY: PANO.y, guessedFloor: PANO.floor })
  }
  async back(): Promise<boolean> {
    const token = this.last<{ roomCode: string; seatToken: string }>('seat_token')
    await this.connect()
    return (await this.ack<[boolean, string?]>('rejoin_room', token))[0]
  }
}

interface Match { a: Client; b: Client; code: string; room: RoomData }

/** What each room must have written by the end of the run. */
const expected: Array<{ name: string; code: string; result: QuickResult | null; gamemode: QuickMatchMode }> = []

async function matches(): Promise<void> {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET is not set')
  const server = createServer((_req, res) => { res.statusCode = 404; res.end() })
  const io = getSocketIO(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const clients: Client[] = []
  const client = async (account: Account): Promise<Client> => {
    const token = await encode({ token: { id: String(account.id), sub: String(account.id), name: account.username }, secret, salt: 'authjs.session-token' })
    const c = new Client(account, url, `authjs.session-token=${token}`)
    clients.push(c)
    return c.connect()
  }

  // One pair in the queue at a time, so nobody meets somebody else's player.
  let queue: Promise<unknown> = Promise.resolve()
  const inQueue = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work)
    queue = next.catch(() => {})
    return next
  }
  const pairUp = (mode: QuickMatchMode = 'standard') => inQueue(async (): Promise<Match> => {
    const [one, two] = fresh(2)
    const a = await client(one)
    const b = await client(two)
    // b queues first, so it is the host and the first seat, but not player A.
    b.socket.emit('quickMatch:join', { mode })
    await until('b queued', () => b.count('quickMatch:queueCount') > 0)
    a.socket.emit('quickMatch:join', { mode })
    await until('paired', () => a.count('quickMatch:found') > 0 && b.count('quickMatch:found') > 0)
    const code = a.last<{ roomCode: string }>('quickMatch:found')!.roomCode
    return { a, b, code, room: rooms.get(code)! }
  })
  const inRound = (m: Match, n: number) => until(`round ${n} in ${m.code}`, () => m.room.status === 'playing' && m.room.currentRound === n && m.room.guessTimeout !== undefined)
  const scored = (m: Match, n: number) => until(`round ${n} scored in ${m.code}`, () => m.room.lastResults?.roundNumber === n)
  /** Play rounds `from` to `to`; the smaller distance scores more. */
  const play = async (m: Match, from: number, to: number, dxA: number, dxB: number) => {
    for (let n = from; n <= to; n++) {
      await inRound(m, n)
      m.a.shoot(dxA)
      m.b.shoot(dxB)
      await scored(m, n)
    }
  }
  const finished = (c: Client, times = 1) => until(`${c.username} sees the podium`, () => c.count('game_finished') >= times)

  const scenario = async (name: string, result: QuickResult | null, run: (m: Match) => Promise<void>, mode: QuickMatchMode = 'standard') => {
    const m = await pairUp(mode)
    expected.push({ name, code: m.code, result, gamemode: mode })
    await run(m).catch((e) => check(false, `${name}: ${e instanceof Error ? e.message : e}`))
    for (const c of [m.a, m.b]) {
      check(!c.log.some((e) => JSON.stringify(e).includes(m.room.quickRated!.matchRef)), `${name}: the matchRef is in no event`)
    }
    console.log(`  played: ${name}`)
  }

  try {
    console.log('- real matches, all at once')
    await Promise.all([
      scenario('played to the end, then a rematch that is left', 'a_won', async (m) => {
        await play(m, 1, 5, 0, 400)
        await finished(m.a)
        await until('back in the lobby', () => m.room.status === 'lobby')
        m.a.socket.emit('set_ready', true)
        m.b.socket.emit('set_ready', true)
        await inRound(m, 1)
        m.a.socket.emit('leave_room')
        await until('a is out', () => m.room.players.size === 1)
      }),
      scenario('Blitz to the end', 'b_won', (m) => play(m, 1, 5, 500, 0), 'blitz'),
      scenario('equal scores: a draw, whoever the podium crowns', 'draw', async (m) => {
        await play(m, 1, 5, 200, 200)
        await finished(m.a)
        eq(m.a.last<{ won?: boolean }[]>('game_finished')?.filter((r) => r.won).length, 1, 'the podium still has one winner')
      }),
      scenario('the leader leaves in round 2', 'a_left', async (m) => {
        await play(m, 1, 1, 0, 600)
        await inRound(m, 2)
        m.a.socket.emit('leave_room')
        await finished(m.b)
      }),
      scenario('left between two rounds', 'b_left', async (m) => {
        await play(m, 1, 1, 0, 0)
        m.b.socket.emit('leave_room')
        await finished(m.a)
      }),
      scenario('both leave in round 1 at the same time', 'a_left', async (m) => {
        await inRound(m, 1)
        m.a.socket.emit('leave_room')
        await until('a is out', () => m.room.players.size === 1)
        m.b.socket.emit('leave_room')
        await until('the room is gone', () => !rooms.has(m.code))
      }),
      scenario('the winner leaves during the final results, then the loser', 'a_won', async (m) => {
        await play(m, 1, 5, 0, 400)
        m.a.socket.emit('leave_room')
        await until('a is out', () => m.room.players.size === 1)
        m.b.socket.emit('leave_room')
        await until('the room is gone', () => !rooms.has(m.code))
      }),
      scenario('queues again in the middle of the match', 'b_left', async (m) => {
        await inRound(m, 1)
        await inQueue(async () => {
          m.b.socket.emit('quickMatch:join', { mode: 'blitz' })
          await until('b is out', () => m.room.players.size === 1)
          m.b.socket.emit('quickMatch:cancel')
          await m.b.ack('sync_state')
        })
      }),
      scenario('left in the lobby, a friend sits down and they play', null, async (m) => {
        m.b.socket.emit('leave_room')
        await until('b is out', () => m.room.players.size === 1)
        const friend = await client(fresh(1)[0])
        const [ok] = await friend.ack<[boolean]>('join_room', { roomCode: m.code })
        check(ok, 'the friend gets the seat')
        m.a.socket.emit('set_ready', true)
        friend.socket.emit('set_ready', true)
        await inRound(m, 1)
        friend.socket.emit('leave_room')
        await finished(m.a)
      }),
      scenario('dropped, back in time, played on', 'b_won', async (m) => {
        await play(m, 1, 1, 400, 0)
        m.a.socket.disconnect()
        await until('a is away', () => Array.from(m.room.players.values()).some((p) => p.disconnectedAt !== null))
        await sleep(1_000)
        check(await m.a.back(), 'a gets the seat back')
        await play(m, 2, 5, 400, 0)
      }),
      scenario('dropped and never back', 'a_left', async (m) => {
        await play(m, 1, 1, 0, 400)
        m.a.socket.disconnect()
        await finished(m.b)
      }),
      scenario('both dropped, neither back', null, async (m) => {
        await play(m, 1, 1, 0, 400)
        m.a.socket.disconnect()
        m.b.socket.disconnect()
        await until('the room is gone', () => !rooms.has(m.code), SEAT_GRACE_MS + 10_000)
      }),
      scenario('both dropped, one back after the other gave up', 'a_left', async (m) => {
        await play(m, 1, 1, 0, 400)
        m.a.socket.disconnect()
        await sleep(15_000)
        m.b.socket.disconnect()
        await until('a gave up', () => m.room.players.size === 1, SEAT_GRACE_MS)
        await sleep(500)
        eq(m.room.quickRated?.phase, 'running', 'nobody won while both were away')
        check(await m.b.back(), 'b gets the seat back')
      }),
      scenario('a panorama does not load in round 2, then somebody leaves', null, async (m) => {
        m.room.panoramaIds[1] = BROKEN
        await play(m, 1, 1, 0, 400)
        await until('called off', () => m.room.status === 'lobby')
        m.a.socket.emit('leave_room')
        await until('a is out', () => m.room.players.size === 1)
      }),
      scenario('the host cannot kick for a win', 'b_left', async (m) => {
        await play(m, 1, 1, 0, 600)
        await inRound(m, 2)
        eq(m.room.hostSocketId, m.b.socket.id, 'b is the host')
        m.b.socket.emit('kick_player', m.a.username)
        await m.b.ack('sync_state')
        eq([m.a.count('kicked'), m.room.players.size], [0, 2], 'a is still in the match')
        m.b.socket.emit('leave_room')
        await finished(m.a)
      }),
    ])
    for (const c of clients) c.socket.disconnect()

    console.log('- the server restarts')
    const [cut, played] = [await pairUp(), await pairUp()]
    await Promise.all([play(cut, 1, 1, 0, 400), play(played, 1, 4, 0, 400)])
    const waiting = await pairUp()
    expected.push(
      { name: 'left after the restart was announced', code: cut.code, result: null, gamemode: 'standard' },
      { name: 'played to the end during the drain', code: played.code, result: 'a_won', gamemode: 'standard' },
      { name: 'still in the lobby when the drain starts', code: waiting.code, result: null, gamemode: 'standard' },
    )
    const drained = drainSockets(60_000)
    cut.a.socket.emit('leave_room')
    await play(played, 5, 5, 0, 400)
    await drained
    eq(pendingQuickRatings(), 0, 'the drain waits until the rating is written')
    eq([waiting.room.status, waiting.room.quickRated?.phase], ['lobby', 'waiting'], 'nothing new starts')
    for (const c of clients) check(!c.log.some((e) => /quickrat/i.test(JSON.stringify(e))), `${c.username} hears nothing about a rating`)
  } finally {
    for (const c of clients) c.socket.disconnect()
    io?.close()
    server.close()
  }

  // At the very end, so a rating that comes late would show up as well.
  for (const e of expected) {
    const rows = await prisma.quickRatedMatch.findMany({ where: { roomCode: e.code, createdAt: { gte: startedAt } } })
    eq(rows.map((r) => [r.result, r.gamemode]), e.result ? [[e.result, e.gamemode]] : [], e.name)
  }
}

/** Every rating is the start plus what the rows say, and every row is counted. */
async function audit(): Promise<void> {
  console.log('- every account adds up')
  const rows = await prisma.quickRatedMatch.findMany({ where: { createdAt: { gte: startedAt } } })
  const users = await prisma.user.findMany({ where: { id: { in: accounts.map((a) => a.id) } }, select: { id: true, username: true, quickRating: true, quickRatedMatches: true } })
  for (const u of users) {
    const mine = rows.flatMap((r) => [
      ...(r.playerAId === u.id ? [r.ratingAAfter - r.ratingABefore] : []),
      ...(r.playerBId === u.id ? [r.ratingBAfter - r.ratingBBefore] : []),
    ])
    eq([u.quickRating, u.quickRatedMatches], [QUICK_RATING_START + mine.reduce((s, d) => s + d, 0), mine.length], u.username)
  }
  check(rows.every((r) => r.playerAId < r.playerBId), 'player A is always the lower id')
  console.log(`  ${rows.length} rated matches, ${users.length} accounts`)
}

const startedAt = new Date()

async function main(): Promise<void> {
  await makeAccounts(60)
  await settling()
  await matches()
  await audit()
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
    console.log(n > 0 ? `quickRatingHeadless: ${n} failures` : `quickRatingHeadless: OK in ${Math.round((Date.now() - t0) / 1000)} s`)
    process.exit(n > 0 ? 1 : 0)
  })
