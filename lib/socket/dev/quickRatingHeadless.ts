/**
 * The quick match rating against a real database and real sockets: every way a
 * match from the queue can end, and that each match moves both ratings once.
 *
 * First the settling alone, many times in parallel and without a database for a
 * while. Then real matches, all at the same time on their own accounts, in real
 * time. Two of those wait for the 45 s in which a dropped player can come back,
 * so the whole run takes about 100 s.
 *
 * Makes the accounts rating-1, rating-2, ... if they are missing and puts their
 * ratings back to the start at the beginning. Writes what a real match writes
 * (payouts to those accounts, Room rows). Panoramas come from a fixture. Local
 * databases only.
 *
 *   set -a; . ./.env.local; set +a; npx tsx lib/socket/dev/quickRatingHeadless.ts
 */
import { randomBytes } from 'crypto'
import { connect, createServer, type AddressInfo, type Socket as NetSocket } from 'net'
import { prisma } from '@/lib/prisma'
import { drainSockets } from '@/lib/socket'
import { QUICK_RATING_START } from '@/lib/versusRating'
import type { QuickMatchMode } from '@/lib/versusTypes'
import { check, eq, room, seat, settingsFor } from '../modes/dev/fixtures'
import { setIO, type VersusServerSocket } from '../io'
import { panoramaSource } from '../panoramaPool'
import { cleanupPlayer, SEAT_GRACE_MS } from '../playerCleanup'
import {
  checkQueuePair,
  markRoundOneShown,
  newQuickRated,
  pendingQuickRatings,
  settleQuickByScore,
  writeQuickRating,
  type QuickResult,
} from '../quickRating'
import { findSeatByUser, rooms } from '../roomState'
import { resolveRound } from '../roundLifecycle'
import type { RoomData } from '../types'
import { checkNothingAboutRatings, PANO, runScript, sleep, startTestServer, testAccounts, until, type TestAccount, type TestClient } from './testServer'

/** A panorama id that does not load. */
const BROKEN = -1
panoramaSource.pick = async (n) => Array.from({ length: n }, (_, i) => i + 1)
panoramaSource.load = async (id) => (id === BROKEN ? null : { id, ...PANO })

const startedAt = new Date()
const written = () => until('ratings written', () => pendingQuickRatings() === 0, 40_000)

/* ── A database that can go away ─────────────────────────────────────── */

/**
 * Everything the server asks the database goes through this port, which can be
 * closed for a while. Has to run before the first query, because lib/prisma.ts
 * reads DATABASE_URL once.
 */
async function databaseWithSwitch(): Promise<{ off: () => void; on: () => Promise<void> }> {
  const url = new URL(process.env.DATABASE_URL ?? '')
  const [host, port] = [url.hostname, Number(url.port || 5432)]
  const open = new Set<NetSocket>()
  const proxy = createServer((client) => {
    const database = connect(port, host)
    for (const [socket, other] of [[client, database], [database, client]]) {
      open.add(socket)
      socket.on('error', () => {})
      socket.on('close', () => { open.delete(socket); other.destroy() })
      socket.pipe(other)
    }
  })
  const listen = (on: number) => new Promise<void>((resolve) => proxy.listen(on, '127.0.0.1', () => resolve()))
  await listen(0)
  const own = (proxy.address() as AddressInfo).port
  url.hostname = '127.0.0.1'
  url.port = String(own)
  process.env.DATABASE_URL = url.toString()
  return {
    off: () => { proxy.close(); for (const s of open) s.destroy() },
    on: () => listen(own),
  }
}

/* ── Accounts ────────────────────────────────────────────────────────── */

let accounts: TestAccount[]
let taken = 0
/** The next `n` accounts nobody uses yet, lower id first. */
function fresh(n: number): TestAccount[] {
  const out = accounts.slice(taken, taken + n).sort((a, b) => a.id - b.id)
  taken += n
  if (out.length < n) throw new Error('not enough accounts')
  return out
}
async function ratingsOf(...who: TestAccount[]): Promise<number[]> {
  const rows = await prisma.user.findMany({ where: { id: { in: who.map((w) => w.id) } }, select: { id: true, quickRating: true } })
  return who.map((w) => rows.find((r) => r.id === w.id)!.quickRating)
}
async function resultsIn(roomCode: string): Promise<string[]> {
  const rows = await prisma.quickRatedMatch.findMany({ where: { roomCode, createdAt: { gte: startedAt } }, orderBy: { id: 'asc' }, select: { result: true, gamemode: true } })
  return rows.map((r) => `${r.result} ${r.gamemode}`)
}

/** Settles a match between these two; a new match unless a matchRef is given. */
function write(a: TestAccount, b: TestAccount, result: QuickResult, matchRef = randomBytes(16).toString('hex')): Promise<boolean> {
  return writeQuickRating({ matchRef, pair: [a.id, b.id], result, gamemode: 'standard', roomCode: 'T1' })
}

/* ── Settling, without a server ──────────────────────────────────────── */

async function settling(database: { off: () => void; on: () => Promise<void> }): Promise<void> {
  console.log('- a new account')
  {
    const name = 'rating-new'
    await prisma.user.deleteMany({ where: { username: name } })
    const made = await prisma.user.create({ data: { username: name, email: `${name}@example.com`, passwordHash: 'x' }, select: { quickRating: true } })
    eq(made.quickRating, QUICK_RATING_START, 'the database gives it the same start value as lib/versusRating.ts')
    await prisma.user.deleteMany({ where: { username: name } })
  }

  console.log('- settling in parallel')
  {
    const [a, b] = fresh(2)
    const wins = await Promise.all(Array.from({ length: 20 }, () => write(a, b, 'a_won', `twenty-${startedAt.getTime()}`)))
    eq(wins.filter(Boolean).length, 1, 'one of 20 settles of one match counts')
    eq(await ratingsOf(a, b), [1016, 988], 'and moves both once')
  }
  {
    // One player in 12 matches that all end now, plus matches between the others.
    const [p, ...others] = fresh(7)
    const jobs: Promise<boolean>[] = []
    for (let i = 0; i < 12; i++) {
      jobs.push(write(p, others[i % 6], i % 3 === 0 ? 'b_won' : 'a_won'))
      const [x, y] = [others[i % 6], others[(i + 1) % 6]].sort((m, n) => m.id - n.id)
      jobs.push(write(x, y, 'a_won'))
    }
    eq((await Promise.all(jobs)).filter(Boolean).length, 24, 'no match is lost and nothing deadlocks')
  }
  {
    const [a, b] = fresh(2)
    eq(await write(a, a, 'a_won'), false, 'one account against itself is not written')
    eq(await write(a, { id: 2_000_000_000, username: '' }, 'a_won'), false, 'nor a match with an account that is gone')
    const self = prisma.quickRatedMatch.create({ data: {
      matchRef: 'self', playerAId: a.id, playerBId: a.id, ratingABefore: 1, ratingAAfter: 1, ratingBBefore: 1, ratingBAfter: 1,
      result: 'draw', gamemode: 'standard', roomCode: 'T1',
    } })
    check(await self.then(() => false, () => true), 'the table refuses it as well')

    for (let i = 0; i < 15; i++) await write(a, b, 'draw')
    eq(await ratingsOf(a, b), [1000, 1000], 'draws between equals move nobody')
    await write(a, b, 'a_won')
    eq(await ratingsOf(a, b), [1012, 991], 'but they are rated matches: after 15 a win is worth 12, not 16')
  }

  console.log('- the last round and a leave at the same moment')
  {
    // The real resolveRound and cleanupPlayer, with a server that says nothing.
    const quiet = { sockets: { sockets: new Map<string, object>() }, to: () => ({ emit: () => {} }) }
    setIO(quiet as unknown as VersusServerSocket)
    const lastRound = (a: TestAccount, b: TestAccount): RoomData => {
      const r = running(a, b, `Q${a.id}`)
      for (const p of r.players.values()) quiet.sockets.sockets.set(p.socketId, {})
      r.currentRound = 1
      seatOf(r, a).guess = { x: PANO.x, y: PANO.y, floor: PANO.floor, submittedAt: Date.now() }
      rooms.set(r.code, r)
      return r
    }

    const [a, b, c, d] = fresh(4)
    const scored = lastRound(a, b)
    await resolveRound(scored, scored.code)
    cleanupPlayer(seatOf(scored, a).socketId, scored.code)
    settleQuickByScore(scored)
    cleanupPlayer(seatOf(scored, b).socketId, scored.code)
    await written()
    eq(await resultsIn(scored.code), ['a_won standard'], 'scored first: the winner may leave, then the other one, it stays a win')
    eq(await ratingsOf(a, b), [1016, 988], 'once')

    const left = lastRound(c, d)
    const resolving = resolveRound(left, left.code)
    cleanupPlayer(seatOf(left, c).socketId, left.code)
    await resolving
    settleQuickByScore(left)
    await written()
    eq(await resultsIn(left.code), ['a_left standard'], 'left first: a loss, and the score does not come after it')
    eq(await ratingsOf(c, d), [988, 1016], 'once')
    for (const code of [scored.code, left.code]) {
      clearTimeout(rooms.get(code)?.resolveTimer)
      rooms.delete(code)
    }
    setIO(null as unknown as VersusServerSocket)
  }

  console.log('- no database for 4 s')
  {
    const [a, b] = fresh(2)
    const r = running(a, b, `GONE${a.id}`)
    seatOf(r, b).score = 5
    database.off()
    settleQuickByScore(r)
    await sleep(4_000)
    eq(pendingQuickRatings(), 1, 'the result is still on its way')
    await database.on()
    await written()
    eq(await resultsIn(r.code), ['b_won standard'], 'and is written once the database is back')
  }
}

const seatOf = (r: RoomData, who: TestAccount) => findSeatByUser(r, who.id)![1]

/** A one-round match from the queue, with round one on screen. */
function running(a: TestAccount, b: TestAccount, code: string): RoomData {
  const r = room(settingsFor('standard', { maxPlayers: 2, rounds: 1 }), [a, b].map((x) => seat(x.username, { userId: x.id })), 1)
  r.code = code
  r.kind = 'quick'
  r.quickRated = newQuickRated(b.id, a.id)
  checkQueuePair(r)
  markRoundOneShown(r)
  return r
}

/* ── Real matches ────────────────────────────────────────────────────── */

/** a is player A of the row; b is the host and has the first seat. */
interface Match { a: TestClient; b: TestClient; code: string; room: RoomData }

/** What each room must have written by the end of the run. */
const expected: Array<{ name: string; code: string; row: string[] }> = []

async function matches(): Promise<void> {
  const server = await startTestServer()

  // One pair in the queue at a time, so nobody meets somebody else's player.
  let queue: Promise<unknown> = Promise.resolve()
  const inQueue = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work)
    queue = next.catch(() => {})
    return next
  }
  const pairUp = (mode: QuickMatchMode = 'standard') => inQueue(async (): Promise<Match> => {
    const [one, two] = fresh(2)
    const a = await server.signIn(one)
    const b = await server.signIn(two)
    // b queues first, so it is the host and the first seat, but not player A.
    await b.join(mode)
    await a.join(mode)
    await Promise.all([a.sees('quickMatch:found'), b.sees('quickMatch:found')])
    return { a, b, code: a.room!.code, room: a.room! }
  })
  const inRound = (m: Match, n: number) => until(`round ${n} in ${m.code}`, () => m.room.status === 'playing' && m.room.currentRound === n && m.room.guessTimeout !== undefined)
  /** Play rounds `from` to `to`; the smaller distance scores more. */
  const play = async (m: Match, from: number, to: number, dxA: number, dxB: number) => {
    for (let n = from; n <= to; n++) {
      await inRound(m, n)
      m.a.shoot(dxA)
      m.b.shoot(dxB)
      await until(`round ${n} scored in ${m.code}`, () => m.room.lastResults?.roundNumber === n)
    }
  }
  const podium = (c: TestClient, times = 1) => c.sees('game_finished', times)
  /** Back in the lobby after a match, both press Gotowy. */
  const rematch = async (m: Match) => {
    await until('back in the lobby', () => m.room.status === 'lobby')
    m.a.socket.emit('set_ready', true)
    m.b.socket.emit('set_ready', true)
    await inRound(m, 1)
  }
  const alone = (m: Match) => until('one is out', () => m.room.players.size === 1)

  const scenario = async (name: string, result: QuickResult | null, run: (m: Match) => Promise<unknown>, mode: QuickMatchMode = 'standard') => {
    const m = await pairUp(mode)
    expected.push({ name, code: m.code, row: result ? [`${result} ${mode}`] : [] })
    await run(m).catch((e) => check(false, `${name}: ${e instanceof Error ? e.message : e}`))
    console.log(`  played: ${name}`)
  }

  try {
    console.log('- real matches, all at once')
    await Promise.all([
      scenario('played to the end, then a rematch that is left', 'a_won', async (m) => {
        await play(m, 1, 5, 0, 400)
        await podium(m.a)
        await rematch(m)
        await m.a.leave()
        await alone(m)
      }),
      scenario('Blitz to the end, then a whole rematch the other one wins', 'b_won', async (m) => {
        await play(m, 1, 5, 500, 0)
        await podium(m.a)
        await rematch(m)
        await play(m, 1, 5, 0, 500)
        await podium(m.a, 2)
        eq(m.a.last<{ username: string }[]>('game_finished')?.[0].username, m.a.account.username, 'the rematch has its own winner')
      }, 'blitz'),
      scenario('equal scores: a draw, whoever the podium crowns', 'draw', async (m) => {
        await play(m, 1, 5, 200, 200)
        await podium(m.a)
        eq(m.a.last<{ won?: boolean }[]>('game_finished')?.filter((r) => r.won).length, 1, 'the podium still has one winner')
      }),
      scenario('the leader leaves in round 2', 'a_left', async (m) => {
        await play(m, 1, 1, 0, 600)
        await inRound(m, 2)
        await m.a.leave()
        await podium(m.b)
      }),
      scenario('left between two rounds', 'b_left', async (m) => {
        await play(m, 1, 1, 0, 0)
        await m.b.leave()
        await podium(m.a)
      }),
      scenario('both leave in round 1, a first', 'a_left', async (m) => {
        await inRound(m, 1)
        await m.a.leave()
        await alone(m)
        await m.b.leave()
        await until('the room is gone', () => !rooms.has(m.code))
      }),
      scenario('the winner leaves during the final results, then the loser', 'a_won', async (m) => {
        await play(m, 1, 5, 0, 400)
        await m.a.leave()
        await alone(m)
        await m.b.leave()
        await until('the room is gone', () => !rooms.has(m.code))
      }),
      scenario('queues again in the middle of the match', 'b_left', async (m) => {
        await inRound(m, 1)
        await inQueue(async () => {
          await m.b.join('blitz')
          await alone(m)
          await m.b.cancel()
        })
      }),
      scenario('left in the lobby, a friend sits down and they play', null, async (m) => {
        await m.b.leave()
        await alone(m)
        const friend = await server.signIn(fresh(1)[0])
        const [ok] = await friend.ack<[boolean]>('join_room', { roomCode: m.code })
        check(ok, 'the friend gets the seat')
        m.a.socket.emit('set_ready', true)
        friend.socket.emit('set_ready', true)
        await inRound(m, 1)
        await friend.leave()
        await podium(m.a)
      }),
      scenario('two breaks in the connection, back in time both times', 'b_won', async (m) => {
        const away = () => Array.from(m.room.players.values()).some((p) => p.disconnectedAt !== null)
        const back = () => m.a.ack<[boolean, string?]>('rejoin_room', m.a.last('seat_token'))
        await play(m, 1, 1, 400, 0)
        // A reload: a new connection asks for the old seat.
        m.a.socket.disconnect()
        await until('a is away', away)
        await sleep(1_000)
        await m.a.connect()
        check((await back())[0], 'a gets the seat back after a reload')
        await play(m, 2, 2, 400, 0)
        // A dead spot: socket.io mends the same connection by itself.
        const mended = new Promise<void>((resolve) => m.a.socket.once('connect', () => resolve()))
        m.a.socket.io.reconnection(true)
        m.a.socket.io.engine.close()
        await mended
        check(m.a.socket.recovered && (await back())[0], 'and after a dead spot')
        await play(m, 3, 5, 400, 0)
      }),
      scenario('dropped and never back', 'a_left', async (m) => {
        await play(m, 1, 1, 0, 400)
        m.a.socket.disconnect()
        await podium(m.b)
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
        await m.b.connect()
        const [ok] = await m.b.ack<[boolean]>('rejoin_room', m.b.last('seat_token'))
        check(ok, 'b gets the seat back')
      }),
      scenario('a panorama does not load for round 2, then somebody leaves', null, async (m) => {
        m.room.panoramaIds[1] = BROKEN
        await play(m, 1, 1, 0, 400)
        await until('called off', () => m.room.status === 'lobby')
        await m.a.leave()
        await alone(m)
      }),
      scenario('a panorama does not load when round 2 is scored, then somebody leaves', null, async (m) => {
        await play(m, 1, 1, 0, 400)
        await inRound(m, 2)
        m.room.currentPanoramaId = BROKEN
        m.a.shoot(0)
        m.b.shoot(400)
        await until('called off', () => m.room.status === 'lobby')
        await m.a.leave()
        await alone(m)
      }),
      scenario('the host cannot kick for a win', 'b_left', async (m) => {
        await play(m, 1, 1, 0, 600)
        await inRound(m, 2)
        eq(m.room.hostSocketId, m.b.socket.id, 'b is the host')
        m.b.socket.emit('kick_player', m.a.account.username)
        await m.b.heard()
        eq([m.a.count('kicked'), m.room.players.size], [0, 2], 'a is still in the match')
        await m.b.leave()
        await podium(m.a)
      }),
    ])
    for (const c of server.clients) c.socket.disconnect()

    console.log('- the server restarts')
    const [cut, played] = [await pairUp(), await pairUp()]
    await Promise.all([play(cut, 1, 1, 0, 400), play(played, 1, 4, 0, 400)])
    const waiting = await pairUp()
    expected.push(
      { name: 'left after the restart was announced', code: cut.code, row: [] },
      { name: 'played to the end during the drain', code: played.code, row: ['a_won standard'] },
      { name: 'still in the lobby when the drain starts', code: waiting.code, row: [] },
    )
    const drained = drainSockets(60_000)
    await cut.a.leave()
    await play(played, 5, 5, 0, 400)
    await drained
    eq(pendingQuickRatings(), 0, 'the drain waits until the rating is written')
    eq([waiting.room.status, waiting.room.quickRated?.phase], ['lobby', 'waiting'], 'nothing new starts')
    checkNothingAboutRatings(server.clients)
  } finally {
    server.close()
  }

  // At the very end, so a rating that comes late would show up as well.
  for (const e of expected) eq(await resultsIn(e.code), e.row, e.name)
}

/** The rows of each account make one chain from the start to its rating now, and all are counted. */
async function audit(): Promise<void> {
  console.log('- every account adds up')
  const rows = await prisma.quickRatedMatch.findMany({ where: { createdAt: { gte: startedAt } }, orderBy: { id: 'asc' } })
  const users = await prisma.user.findMany({ where: { id: { in: accounts.map((a) => a.id) } }, select: { id: true, username: true, quickRating: true, quickRatedMatches: true } })
  for (const u of users) {
    const mine = rows
      .filter((r) => r.playerAId === u.id || r.playerBId === u.id)
      .map((r) => (r.playerAId === u.id ? [r.ratingABefore, r.ratingAAfter] : [r.ratingBBefore, r.ratingBAfter]))
    const start = [QUICK_RATING_START, ...mine.map(([, after]) => after)]
    eq([...mine.map(([before]) => before), u.quickRating], start, `${u.username}: each match starts where the last one ended`)
    eq(u.quickRatedMatches, mine.length, `${u.username}: every match is counted`)
  }
  check(rows.every((r) => r.playerAId < r.playerBId), 'player A is always the lower id')
  console.log(`  ${rows.length} rated matches, ${users.length} accounts`)
}

runScript('quickRatingHeadless', async () => {
  const database = await databaseWithSwitch()
  accounts = await testAccounts('rating', 60)
  const ids = accounts.map((a) => a.id)
  await prisma.quickRatedMatch.deleteMany({ where: { OR: [{ playerAId: { in: ids } }, { playerBId: { in: ids } }] } })
  await settling(database)
  await matches()
  await audit()
})
