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
import { closestBot } from '@/lib/bots/roster'
import { prisma } from '@/lib/prisma'
import { drainSockets } from '@/lib/socket'
import { QUICK_LOOK_AGAIN_MS, QUICK_NO_PANORAMA_WAIT_MS, QUICK_RATING_READS_PER_MINUTE, QUICK_RATING_START } from '@/lib/versusRating'
import { check, eq } from '../modes/dev/fixtures'
import { queueIsWatched, ratingSource, suggestBot } from '../matchmakingHandlers'
import { panoramaSource } from '../panoramaPool'
import { quickMatchQueue, quickMatchTimers, rooms } from '../roomState'
import { checkNothingAboutRatings, runScript, sleep, startTestServer, testAccounts, until, type TestAccount, type TestClient, type TestServer } from './testServer'

/* ── Two things that can be held up or broken ────────────────────────── */

/** Something the server waits for, which a case can stop halfway. */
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
let reads = 0
let readFails = false
const readFromDatabase = ratingSource.read
ratingSource.read = async (userId) => {
  reads++
  await reading.pass()
  if (readFails) throw new Error('the database is away')
  return readFromDatabase(userId)
}

/* ── Players ─────────────────────────────────────────────────────────── */

let server: TestServer
let accounts: TestAccount[]
let used = 0

/** A player nobody has used yet, with this rating. */
async function player(quickRating: number, more: { botElo?: number; botMatchesPlayed?: number } = {}): Promise<TestClient> {
  const account = accounts[used++]
  if (!account) throw new Error('not enough accounts')
  await prisma.user.update({ where: { id: account.id }, data: { quickRating, ...more } })
  return server.signIn(account)
}
const players = (...ratings: number[]) => Promise.all(ratings.map((r) => player(r)))
const id = (c: TestClient) => c.account.id

/** In the queue with a rating, or already in a room. */
async function queue(c: TestClient, mode: 'standard' | 'blitz' = 'standard'): Promise<void> {
  await c.join(mode)
  await until('queued', () => c.count('quickMatch:found') > 0 || (c.entry !== undefined && c.entry.rating !== null))
}
/** Who sits in the room this player was sent to, host first. */
const seated = (c: TestClient) => Array.from(c.room?.players.values() ?? []).map((p) => p.userId)
async function paired(a: TestClient, b: TestClient, timeoutMs = 5_000): Promise<void> {
  await Promise.all([a.sees('quickMatch:found', 1, timeoutMs), b.sees('quickMatch:found', 1, timeoutMs)])
}
async function done(...who: TestClient[]): Promise<void> {
  for (const c of who) { await c.cancel(); await c.leave() }
}

/* ── Cases ───────────────────────────────────────────────────────────── */

/** Klasyk, in real time: two people far apart, and a clock that is set back. */
async function farApart(): Promise<void> {
  const [weak, strong] = await players(900, 1900)
  const from = performance.now()
  await queue(weak)
  await queue(strong)
  check(queueIsWatched(), 'two people wait: the queue is looked at again')
  const { now } = Date
  Date.now = () => now() - 3_600_000
  await sleep(13_000)
  eq([weak.count('quickMatch:found'), strong.count('quickMatch:found')], [0, 0], '1000 points apart: not yet after 13 s')
  await paired(weak, strong, 8_000).finally(() => { Date.now = now })
  const waited = performance.now() - from
  check(waited >= 15_000 && waited < 17_500, `then they get each other after 15 s (${Math.round(waited)} ms), whatever the clock on the wall says`)
  eq(seated(weak), [id(weak), id(strong)], 'the one who waited longer is the host')
  eq([weak.count('quickMatch:noOpponent'), strong.count('quickMatch:noOpponent')], [0, 0], 'and neither was offered a bot')
  await done(weak, strong)
}

/** Blitz meanwhile: the closest two, then a bot offer for the one left over. */
async function closestThenAlone(): Promise<void> {
  const [a, b, c] = await players(1900, 2150, 2140)
  await queue(a, 'blitz')
  await queue(b, 'blitz')
  await queue(c, 'blitz')
  await paired(b, c)
  eq(seated(b), [id(b), id(c)], 'the closest two play, not the two who waited longest')
  eq(b.room?.settings.gamemode, 'blitz', 'in their own mode, while two Klasyk players wait')
  eq([a.count('quickMatch:found'), a.last('quickMatch:queueCount')], [0, 1], 'the third one waits on')
  await done(b, c)

  await a.sees('quickMatch:noOpponent', 1, 27_000)
  const since = a.entry?.queuedAt ?? 0
  check(Math.abs(performance.now() - since - 25_000) < 1_500, 'the bot offer comes after 25 s')
  eq(a.last('quickMatch:noOpponent'), { suggestedBotKey: closestBot(1900).key, waitedMs: 25_000 }, 'with a bot of that level')
  check(a.entry !== undefined, 'and the player is still in the queue')
  const late = await player(2400)
  await queue(late, 'blitz')
  await paired(a, late)
  eq(seated(a), [id(a), id(late)], 'so whoever comes later still gets them')
  await done(a, late)
}

async function botOffer(): Promise<void> {
  console.log('- which bot is offered')
  const bot = (rating: number) => closestBot(rating).key
  const never = await player(1900, { botElo: 1000, botMatchesPlayed: 0 })
  const plays = await player(1900, { botElo: 500, botMatchesPlayed: 1 })
  check(new Set([bot(500), bot(1000), bot(1900)]).size === 3, 'three different bots')
  eq(await suggestBot(id(never)), bot(1900), 'never played a bot: by the quick match rating')
  eq(await suggestBot(id(plays)), bot(500), 'played one: by the bot ladder')
  eq(await suggestBot(2_000_000_000), bot(QUICK_RATING_START), 'an account that is gone: the start value')
}

async function whileTheRatingIsRead(): Promise<void> {
  console.log('- while the rating is read')
  const [a, b, c, d, e] = await players(1000, 1000, 1000, 1000, 1000)
  reading.close()
  await a.join()
  eq([a.entry?.rating, a.last('quickMatch:queueCount')], [null, 1], 'in the queue at once, not yet paired')
  await a.cancel()
  await b.join()
  b.socket.disconnect()
  await until('b is gone', () => ![...quickMatchQueue.values()].some((x) => x.userId === id(b)))
  await c.join()
  const tab = await server.signIn(c.account)
  await tab.join()
  eq([tab.last('error'), tab.entry], ['Już szukasz gry w innej karcie', undefined], 'a second tab is refused')
  await d.join()
  await d.join('blitz')
  await e.join('blitz')
  eq(reading.waiting, 6, 'six reads on their way')
  eq(d.count('quickMatch:found'), 0, 'nobody is paired without a rating')
  reading.let()
  await paired(d, e)
  await sleep(100)
  eq(seated(d), [id(d), id(e)], 'switched queues: paired in the second one')
  eq([...quickMatchQueue.values()].map((x) => x.userId), [id(c)], 'cancelled, dropped, switched: nobody is left behind')
  eq([a, b, tab].map((x) => x.count('quickMatch:found')), [0, 0, 0], 'or paired')

  readFails = true
  const strong = await player(2400)
  await queue(strong)
  await paired(c, strong)
  readFails = false
  eq(seated(c), [id(c), id(strong)], 'the read fails: the start value, and they play')
  await done(c, d, e, strong)
}

/** A script that sends the event over and over, with nobody else in the queue. */
async function joinsOverAndOver(): Promise<void> {
  console.log('- one player joins 2000 times in a row')
  const [a, b] = await players(1000, 1000)
  const before = reads
  for (let i = 0; i < 1_000; i++) {
    a.socket.emit('quickMatch:join', { mode: 'blitz' })
    if (i % 2) a.socket.emit('quickMatch:cancel')
    a.socket.emit('quickMatch:join', { mode: 'standard' })
  }
  await queue(a)
  eq(reads - before, QUICK_RATING_READS_PER_MINUTE, 'the database is asked 30 times, not 2000')
  eq([...quickMatchQueue.values()].map((x) => x.userId), [id(a)], 'and there is one entry')
  await queue(b)
  await paired(a, b)
  eq(reads - before, QUICK_RATING_READS_PER_MINUTE + 1, 'the next player is read as usual, and they play')
  await done(a, b)
}

async function whileAMatchIsSetUp(): Promise<void> {
  console.log('- while a match is set up')
  // Drops: the next one takes the place, without anybody joining.
  {
    const [a, b, c] = await players(1000, 1000, 1050)
    picking.close()
    await queue(a)
    await queue(b)
    await until('being set up', () => picking.waiting === 1)
    const tab = await server.signIn(a.account)
    await tab.join()
    eq([tab.last('error'), tab.entry], ['Już szukasz gry w innej karcie', undefined], 'a second tab is refused then, too')
    await queue(c)
    eq([c.last('quickMatch:queueCount'), picking.waiting], [1, 1], 'the third one waits alone')
    b.socket.disconnect()
    await until('b is gone', () => ![...quickMatchQueue.values()].some((x) => x.userId === id(b)))
    picking.let()
    await paired(a, c)
    eq(seated(a), [id(a), id(c)], 'one drops: the other one gets the next in the queue')
    check(quickMatchQueue.size === 0 && quickMatchTimers.size === 0 && a.room!.players.size === 2, 'no ghost in the queue or the room')
    await done(a, c)
  }
  // Cancels, and the one who stays keeps the time they waited.
  {
    const [a, b] = await players(1000, 1000)
    picking.close()
    await queue(a)
    await queue(b)
    await until('being set up', () => picking.waiting === 1)
    const since = a.entry!.queuedAt
    await b.cancel()
    picking.let()
    await until('free again', () => a.entry?.pairing === false)
    await b.heard()
    eq([b.entry, b.count('quickMatch:found')], [undefined, 0], 'one cancels: they are not put in a room')
    eq([a.entry?.queuedAt, a.count('quickMatch:found'), a.last('quickMatch:queueCount')], [since, 0, 1], 'the other one waits on, from the same moment')
    check(quickMatchTimers.has(a.socket.id!), 'and still gets the bot offer')
    // Switches the queue.
    picking.close()
    const c = await player(1000)
    await queue(c)
    await until('being set up', () => picking.waiting === 1)
    await c.join('blitz')
    picking.let()
    await until('free again', () => a.entry?.pairing === false && c.entry?.rating !== null)
    eq([c.entry?.mode, c.count('quickMatch:found'), a.count('quickMatch:found')], ['blitz', 0, 0], 'one switches to Blitz: they wait there, in no room')
    eq(quickMatchQueue.size, 2, 'with one entry each')
    // Cancels and queues again: a new wait, and a new match.
    picking.close()
    await queue(c)
    await until('being set up', () => picking.waiting === 1)
    await c.cancel()
    await queue(c)
    picking.let()
    await paired(a, c)
    eq([a.count('quickMatch:found'), c.count('quickMatch:found')], [1, 1], 'cancelled and back at once: one room, not two')

    // One leaves the lobby; the other one queues again and gets somebody else.
    const first = a.room
    await c.leave()
    const d = await player(1050)
    await queue(a)
    await queue(d)
    await until('paired again', () => a.count('quickMatch:found') === 2 && d.count('quickMatch:found') === 1)
    check(a.room !== first && a.room === d.room, 'left alone in the lobby, queued again: a new room')
    await done(a, d)
  }
}

async function nothingToPlay(): Promise<void> {
  console.log('- no panoramas')
  const [a, b] = await players(1000, 1000)
  panoramas = false
  const before = picks
  await queue(a)
  await queue(b)
  await Promise.all([a.sees('error'), b.sees('error')])
  eq([a.last('error'), b.last('error')], ['Brak dostępnych panoram', 'Brak dostępnych panoram'], 'both are told')
  await sleep(QUICK_NO_PANORAMA_WAIT_MS - 1_000)
  eq([picks - before, quickMatchQueue.size], [1, 2], 'both stay, and it is not tried again every second')
  panoramas = true
  await paired(a, b, 3_000)
  eq(seated(a), [id(a), id(b)], 'once there are panoramas they play, without queueing again')
  await done(a, b)
}

async function crowd(): Promise<void> {
  console.log('- a crowd')
  const all = await players(...Array.from({ length: 16 }, (_, i) => 1000 + i * 5))
  await Promise.all(all.map((c, i) => c.join(i % 2 ? 'blitz' : 'standard')))
  await until('all paired', () => all.every((c) => c.count('quickMatch:found') > 0))
  eq(all.map((c) => c.count('quickMatch:found')), all.map(() => 1), '16 people at once: everybody is in one room')
  const codes = new Set(all.map((c) => c.room!.code))
  eq([codes.size, [...codes].map((code) => rooms.get(code)!.players.size)], [8, Array(8).fill(2)], 'eight rooms with two people each')
  eq(quickMatchQueue.size, 0, 'and an empty queue')
  await done(...all)
}

async function timerAndDrain(): Promise<void> {
  console.log('- the timer, and a restart')
  await sleep(QUICK_LOOK_AGAIN_MS + 200)
  eq(queueIsWatched(), false, 'nobody waits: no timer')
  const [a, b, c, d] = await players(500, 1000, 1500, 1500)
  await queue(a)
  eq(queueIsWatched(), false, 'one player: no timer')
  await queue(b, 'blitz')
  eq(queueIsWatched(), false, 'one in each queue: no timer')
  await queue(b)
  eq(queueIsWatched(), true, 'two in one queue: a timer')
  await b.cancel()
  await sleep(QUICK_LOOK_AGAIN_MS + 200)
  eq(queueIsWatched(), false, 'one left: it stops by itself')

  await queue(b)
  picking.close()
  await queue(c)
  await queue(d)
  await until('being set up', () => picking.waiting === 1)
  eq(queueIsWatched(), true, 'two wait and two are being paired')
  const drained = drainSockets(2_000)
  eq([queueIsWatched(), quickMatchQueue.size, quickMatchTimers.size], [false, 0, 0], 'the server restarts: no timer, no queue, no offers')
  picking.let()
  await drained
  await Promise.all([a, b, c, d].map((x) => x.heard()))
  eq([a, b, c, d].map((x) => x.count('error')), [1, 1, 1, 1], 'everyone is told once, also the two who were being paired')
  eq([c.count('quickMatch:found'), d.count('quickMatch:found'), queueIsWatched()], [0, 0, false], 'and nobody is seated')
}

runScript('quickPairingHeadless', async () => {
  accounts = await testAccounts('pairing', 60)
  server = await startTestServer()
  try {
    console.log('- two people far apart, and three in the other queue')
    await Promise.all([farApart(), closestThenAlone()])
    await botOffer()
    await whileTheRatingIsRead()
    await joinsOverAndOver()
    await whileAMatchIsSetUp()
    await nothingToPlay()
    await crowd()
    await timerAndDrain()
    checkNothingAboutRatings(server.clients)
    eq(await prisma.quickRatedMatch.count({ where: { playerAId: { in: accounts.map((a) => a.id) } } }), 0, 'leaving the lobby rated nobody')
  } finally {
    server.close()
  }
})
