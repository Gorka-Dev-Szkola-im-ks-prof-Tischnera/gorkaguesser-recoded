/**
 * The quick match queue over real sockets and a real database: who is paired
 * and when, what happens to people who go away while a rating is read or a match
 * is set up, the bot offer, and the timer that looks at the queue again.
 *
 * Who fits whom is checked without a server in quickPairing.ts. This one runs in
 * real time (about 35 s, because the bot offer comes after 25 s).
 *
 * Makes the accounts pairing-1, pairing-2, ... if they are missing and sets
 * their ratings. Nobody gets to round one, so nothing is paid or rated.
 * Panoramas come from a fixture. Local databases only.
 *
 *   set -a; . ./.env.local; set +a; npx tsx lib/socket/dev/quickPairingHeadless.ts
 */
import { createServer } from 'http'
import type { AddressInfo } from 'net'
import { io as connectClient, type Socket } from 'socket.io-client'
import { encode } from 'next-auth/jwt'
import { closestBot } from '@/lib/bots/roster'
import type { PrismaClient } from '@/lib/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { drainSockets, getSocketIO } from '@/lib/socket'
import { QUICK_LOOK_AGAIN_MS, QUICK_RATING_START, QUICK_RETRY_MS } from '@/lib/versusRating'
import type { QuickMatchMode } from '@/lib/versusTypes'
import { check, eq, failureCount } from '../modes/dev/fixtures'
import { suggestBot } from '../matchmakingHandlers'
import { panoramaSource } from '../panoramaPool'
import { quickMatchQueue, quickMatchTimers, rooms } from '../roomState'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
async function until(what: string, ok: () => boolean, timeoutMs = 5_000): Promise<void> {
  const deadline = performance.now() + timeoutMs
  while (!ok()) {
    if (performance.now() > deadline) throw new Error(`timed out: ${what}`)
    await sleep(10)
  }
}

/* ── Things that can be held up or broken ────────────────────────────── */

/** Something the server awaits, which a case can stop halfway. */
class Gate {
  waiting = 0
  private open: Promise<void> = Promise.resolve()
  private release = () => {}
  close(): void { this.open = new Promise((r) => { this.release = r }) }
  let(): void { this.release(); this.open = Promise.resolve() }
  async pass(): Promise<void> {
    this.waiting++
    await this.open
    this.waiting--
  }
}

const picking = new Gate()
let picks = 0
let panoramas = true
panoramaSource.pick = async (n) => {
  picks++
  await picking.pass()
  return panoramas ? Array.from({ length: n }, (_, i) => i + 1) : []
}

const reading = new Gate()
let readFails = false
{
  void prisma.user // makes the client that lib/prisma.ts keeps here
  const holder = globalThis as unknown as { prisma: PrismaClient }
  holder.prisma = holder.prisma.$extends({
    query: {
      user: {
        async findUnique({ args, query }) {
          if (args.select?.quickRating && !args.select.botElo) {
            await reading.pass()
            if (readFails) throw new Error('the database is away')
          }
          return query(args)
        },
      },
    },
  }) as unknown as PrismaClient
}

/** The timers that look at the queue again, seen from outside. */
const looking = new Set<unknown>()
{
  const { setInterval: set, clearInterval: clear } = globalThis
  globalThis.setInterval = ((fn: () => void, ms?: number, ...rest: unknown[]) => {
    const t = set(fn, ms, ...rest)
    if (fn.name === 'matchWaiting') looking.add(t)
    return t
  }) as typeof setInterval
  globalThis.clearInterval = ((t?: NodeJS.Timeout) => { looking.delete(t); clear(t) }) as typeof clearInterval
}

/* ── Players ─────────────────────────────────────────────────────────── */

class Client {
  readonly log: { name: string; args: unknown[] }[] = []
  constructor(readonly userId: number, readonly socket: Socket) {
    socket.onAny((name: string, ...args: unknown[]) => { this.log.push({ name, args }) })
  }
  get id(): string { return this.socket.id! }
  count(name: string): number { return this.log.filter((e) => e.name === name).length }
  last<T>(name: string): T | undefined { return this.log.filter((e) => e.name === name).at(-1)?.args[0] as T | undefined }
  get entry() { return quickMatchQueue.get(this.id) }
  get room() { return rooms.get(this.last<{ roomCode: string }>('quickMatch:found')?.roomCode ?? '') }
  /** Asks to queue, and waits until the server has heard it. */
  async ask(mode: QuickMatchMode = 'standard'): Promise<void> {
    this.socket.emit('quickMatch:join', { mode })
    await this.heard()
  }
  /** Is in the queue, with a rating. */
  async queue(mode: QuickMatchMode = 'standard'): Promise<void> {
    await this.ask(mode)
    await until('queued', () => this.count('quickMatch:found') > 0 || (this.entry !== undefined && this.entry.rating !== null))
  }
  async cancel(): Promise<void> {
    this.socket.emit('quickMatch:cancel')
    await this.heard()
  }
  /** A round trip: everything sent before it has reached the handlers. */
  heard(): Promise<void> { return new Promise((r) => this.socket.emit('sync_state', () => r())) }
}

let connect: (userId: number) => Promise<Client>
const clients: Client[] = []
const ids: number[] = []
let used = 0

/** One player nobody has used yet, with this rating. */
async function player(quickRating: number, more: { botElo?: number; botMatchesPlayed?: number } = {}): Promise<Client> {
  const id = ids[used++]
  if (id === undefined) throw new Error('not enough accounts')
  await prisma.user.update({ where: { id }, data: { quickRating, ...more } })
  return connect(id)
}
const players = (...ratings: number[]) => Promise.all(ratings.map((r) => player(r)))

/** Who sits in the room this client was sent to, host first. */
const seated = (c: Client) => Array.from(c.room?.players.values() ?? []).map((p) => p.userId)
const paired = (a: Client, b: Client, timeoutMs?: number) =>
  until('paired', () => a.count('quickMatch:found') > 0 && b.count('quickMatch:found') > 0, timeoutMs)
async function leave(...who: Client[]): Promise<void> {
  for (const c of who) { c.socket.emit('leave_room'); c.socket.emit('quickMatch:cancel'); await c.heard() }
}

/* ── Cases ───────────────────────────────────────────────────────────── */

/** Klasyk, in real time: two people far apart, and a clock that is set back. */
async function farApart(): Promise<void> {
  const [weak, strong] = await players(900, 1900)
  const from = performance.now()
  await weak.queue()
  await strong.queue()
  eq(looking.size, 1, 'two people wait: the queue is looked at again')
  const { now } = Date
  Date.now = () => now() - 3_600_000
  await sleep(13_000)
  eq([weak.count('quickMatch:found'), strong.count('quickMatch:found')], [0, 0], '1000 points apart: not yet after 13 s')
  await paired(weak, strong, 8_000).finally(() => { Date.now = now })
  const waited = performance.now() - from
  check(waited >= 15_000 && waited < 17_500, `then they get each other after 15 s (${Math.round(waited)} ms), whatever the clock on the wall says`)
  eq(seated(weak), [weak.userId, strong.userId], 'the one who waited longer is the host')
  eq([weak.count('quickMatch:noOpponent'), strong.count('quickMatch:noOpponent')], [0, 0], 'and neither was offered a bot')
  await leave(weak, strong)
}

/** Blitz meanwhile: the closest two, then a bot offer for the one left over. */
async function closestThenAlone(): Promise<void> {
  const [a, b, c] = await players(1000, 1150, 1140)
  await a.queue('blitz')
  await b.queue('blitz')
  await c.queue('blitz')
  await paired(b, c)
  eq(seated(b), [b.userId, c.userId], 'the closest two play, not the two who waited longest')
  eq(b.room?.settings.gamemode, 'blitz', 'in their own mode, while two Klasyk players wait')
  eq([a.count('quickMatch:found'), a.last('quickMatch:queueCount')], [0, 1], 'the third one waits on')
  await leave(b, c)

  await until('the offer', () => a.count('quickMatch:noOpponent') > 0, 27_000)
  const since = a.entry?.queuedAt ?? 0
  check(Math.abs(performance.now() - since - 25_000) < 1_500, 'the bot offer comes after 25 s')
  eq(a.last('quickMatch:noOpponent'), { suggestedBotKey: closestBot(1000).key, waitedMs: 25_000 }, 'with a bot of that level')
  check(a.entry !== undefined, 'and the player is still in the queue')
  const late = await player(2400)
  await late.queue('blitz')
  await paired(a, late)
  eq(seated(a), [a.userId, late.userId], 'so whoever comes later still gets them')
  await leave(a, late)
}

async function botOffer(): Promise<void> {
  console.log('- which bot is offered')
  const bot = (rating: number) => closestBot(rating).key
  const never = await player(1900, { botElo: 1000, botMatchesPlayed: 0 })
  const plays = await player(1900, { botElo: 500, botMatchesPlayed: 1 })
  check(new Set([bot(500), bot(1000), bot(1900)]).size === 3, 'three different bots')
  eq(await suggestBot(never.userId), bot(1900), 'never played a bot: by the quick match rating')
  eq(await suggestBot(plays.userId), bot(500), 'played one: by the bot ladder')
  eq(await suggestBot(2_000_000_000), bot(QUICK_RATING_START), 'an account that is gone: the start value')
}

async function whileTheRatingIsRead(): Promise<void> {
  console.log('- while the rating is read')
  const [a, b, c, d, e] = await players(1000, 1000, 1000, 1000, 1000)
  reading.close()
  await a.ask()
  eq([a.entry?.rating, a.last('quickMatch:queueCount')], [null, 1], 'in the queue at once, not yet paired')
  await a.cancel()
  await b.ask()
  b.socket.disconnect()
  await until('b is gone', () => ![...quickMatchQueue.values()].some((x) => x.userId === b.userId))
  await c.ask()
  const tab = await connect(c.userId)
  await tab.ask()
  eq([tab.last('error'), tab.entry], ['Już szukasz gry w innej karcie', undefined], 'a second tab is refused')
  await d.ask()
  await d.ask('blitz')
  await e.ask('blitz')
  eq(reading.waiting, 6, 'six reads on their way')
  eq(d.count('quickMatch:found'), 0, 'nobody is paired without a rating')
  reading.let()
  await paired(d, e)
  await sleep(100)
  eq(seated(d), [d.userId, e.userId], 'switched queues: paired in the second one')
  eq([...quickMatchQueue.values()].map((x) => x.userId), [c.userId], 'cancelled, dropped, switched: nobody is left behind')
  eq([a, b, tab].map((x) => x.count('quickMatch:found')), [0, 0, 0], 'or paired')

  readFails = true
  const [strong] = await players(2400)
  await strong.queue()
  await paired(c, strong)
  readFails = false
  eq(seated(c), [c.userId, strong.userId], 'the read fails: the start value, and they play')
  await leave(c, d, e, strong)
}

async function whileAMatchIsSetUp(): Promise<void> {
  console.log('- while a match is set up')
  // Drops: the next one takes the place, without anybody joining.
  {
    const [a, b, c] = await players(1000, 1000, 1050)
    picking.close()
    await a.queue()
    await b.queue()
    await until('being set up', () => picking.waiting === 1)
    const tab = await connect(a.userId)
    await tab.ask()
    eq([tab.last('error'), tab.entry], ['Już szukasz gry w innej karcie', undefined], 'a second tab is refused then, too')
    await c.queue()
    eq([c.last('quickMatch:queueCount'), picking.waiting], [1, 1], 'the third one waits alone')
    const lost = b.id
    b.socket.disconnect()
    await until('b is gone', () => !quickMatchQueue.has(lost))
    picking.let()
    await paired(a, c)
    eq(seated(a), [a.userId, c.userId], 'one drops: the other one gets the next in the queue')
    check(quickMatchQueue.size === 0 && quickMatchTimers.size === 0 && a.room!.players.size === 2, 'no ghost in the queue or the room')
    await leave(a, c)
  }
  // Cancels, and the one who stays keeps the time they waited.
  {
    const [a, b] = await players(1000, 1000)
    picking.close()
    await a.queue()
    await b.queue()
    await until('being set up', () => picking.waiting === 1)
    const since = a.entry!.queuedAt
    await b.cancel()
    picking.let()
    await until('free again', () => a.entry?.pairing === false)
    await b.heard()
    eq([b.entry, b.count('quickMatch:found')], [undefined, 0], 'one cancels: they are not put in a room')
    eq([a.entry?.queuedAt, a.count('quickMatch:found'), a.last('quickMatch:queueCount')], [since, 0, 1], 'the other one waits on, from the same moment')
    check(quickMatchTimers.has(a.id), 'and still gets the bot offer')
    // Switches the queue.
    picking.close()
    const [c] = await players(1000)
    await c.queue()
    await until('being set up', () => picking.waiting === 1)
    await c.ask('blitz')
    picking.let()
    await until('free again', () => a.entry?.pairing === false && c.entry?.rating !== null)
    eq([c.entry?.mode, c.count('quickMatch:found'), a.count('quickMatch:found')], ['blitz', 0, 0], 'one switches to Blitz: they wait there, in no room')
    eq(quickMatchQueue.size, 2, 'with one entry each')
    // Cancels and queues again: a new wait, and a new match.
    picking.close()
    await c.queue()
    await until('being set up', () => picking.waiting === 1)
    await c.cancel()
    await c.queue()
    picking.let()
    await paired(a, c)
    eq([a.count('quickMatch:found'), c.count('quickMatch:found')], [1, 1], 'cancelled and back at once: one room, not two')
    await leave(a, c)
  }
}

async function nothingToPlay(): Promise<void> {
  console.log('- no panoramas')
  const [a, b] = await players(1000, 1000)
  panoramas = false
  const before = picks
  await a.queue()
  await b.queue()
  await until('told', () => a.count('error') > 0 && b.count('error') > 0)
  eq([a.last('error'), b.last('error')], ['Brak dostępnych panoram', 'Brak dostępnych panoram'], 'both are told')
  await sleep(QUICK_RETRY_MS - 1_000)
  eq([picks - before, quickMatchQueue.size], [1, 2], 'both stay, and it is not tried again every second')
  panoramas = true
  await paired(a, b, 3_000)
  eq(seated(a), [a.userId, b.userId], 'once there are panoramas they play, without queueing again')
  await leave(a, b)
}

async function crowd(): Promise<void> {
  console.log('- a crowd')
  const all = await players(...Array.from({ length: 16 }, (_, i) => 1000 + i * 5))
  await Promise.all(all.map((c, i) => c.ask(i % 2 ? 'blitz' : 'standard')))
  await until('all paired', () => all.every((c) => c.count('quickMatch:found') > 0))
  eq(all.map((c) => c.count('quickMatch:found')), all.map(() => 1), '16 people at once: everybody is in one room')
  const codes = new Set(all.map((c) => c.room!.code))
  eq([codes.size, [...codes].map((code) => rooms.get(code)!.players.size)], [8, Array(8).fill(2)], 'eight rooms with two people each')
  eq(quickMatchQueue.size, 0, 'and an empty queue')
  await leave(...all)
}

async function timerAndDrain(): Promise<void> {
  console.log('- the timer, and a restart')
  await sleep(QUICK_LOOK_AGAIN_MS + 200)
  eq(looking.size, 0, 'nobody waits: no timer')
  const [a, b, c, d] = await players(500, 1000, 1500, 1500)
  await a.queue()
  eq(looking.size, 0, 'one player: no timer')
  await b.queue('blitz')
  eq(looking.size, 0, 'one in each queue: no timer')
  await b.queue()
  eq(looking.size, 1, 'two in one queue: a timer')
  await b.cancel()
  await sleep(QUICK_LOOK_AGAIN_MS + 200)
  eq(looking.size, 0, 'one left: it stops by itself')

  await b.queue()
  picking.close()
  await c.queue()
  await d.queue()
  await until('being set up', () => picking.waiting === 1)
  eq(looking.size, 1, 'two wait and two are being paired')
  const drained = drainSockets(2_000)
  eq([looking.size, quickMatchQueue.size, quickMatchTimers.size], [0, 0, 0], 'the server restarts: no timer, no queue, no offers')
  picking.let()
  await drained
  await Promise.all([a, b, c, d].map((x) => x.heard()))
  eq([a, b, c, d].map((x) => x.count('error')), [1, 1, 1, 1], 'everyone is told once, also the two who were being paired')
  eq([c.count('quickMatch:found'), d.count('quickMatch:found'), looking.size], [0, 0, 0], 'and nobody is seated')
}

/* ── Run ─────────────────────────────────────────────────────────────── */

async function main(): Promise<void> {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET is not set')
  for (let i = 1; i <= 50; i++) {
    const username = `pairing-${i}`
    const { id } = await prisma.user.upsert({
      where: { username },
      create: { username, email: `${username}@example.com`, passwordHash: 'x' },
      update: { botElo: 1000, botMatchesPlayed: 0 },
      select: { id: true },
    })
    ids.push(id)
  }
  const server = createServer((_req, res) => { res.statusCode = 404; res.end() })
  const io = getSocketIO(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  connect = async (userId) => {
    const token = await encode({ token: { id: String(userId), sub: String(userId) }, secret, salt: 'authjs.session-token' })
    const socket = connectClient(url, {
      path: '/api/socket', transports: ['websocket'], extraHeaders: { cookie: `authjs.session-token=${token}` }, reconnection: false, forceNew: true,
    })
    const c = new Client(userId, socket)
    clients.push(c)
    await new Promise<void>((resolve, reject) => { socket.once('connect', () => resolve()); socket.once('connect_error', reject) })
    return c
  }

  try {
    console.log('- two people far apart, and three in the other queue')
    await Promise.all([farApart(), closestThenAlone()])
    await botOffer()
    await whileTheRatingIsRead()
    await whileAMatchIsSetUp()
    await nothingToPlay()
    await crowd()
    await timerAndDrain()
    check(clients.every((c) => !/rating|queuedAt|pairing"/i.test(JSON.stringify(c.log))), 'nobody hears anything about a rating')
    eq(await prisma.quickRatedMatch.count({ where: { playerAId: { in: ids } } }), 0, 'leaving the lobby rated nobody')
  } finally {
    for (const c of clients) c.socket.disconnect()
    io?.close()
    server.close()
  }
}

const t0 = performance.now()
main()
  .catch((e) => {
    console.error(e)
    check(false, 'headless run threw')
  })
  .finally(async () => {
    await prisma.$disconnect().catch(() => {})
    const n = failureCount()
    console.log(n > 0 ? `quickPairingHeadless: ${n} failures` : `quickPairingHeadless: OK in ${Math.round((performance.now() - t0) / 1000)} s`)
    process.exit(n > 0 ? 1 : 0)
  })
