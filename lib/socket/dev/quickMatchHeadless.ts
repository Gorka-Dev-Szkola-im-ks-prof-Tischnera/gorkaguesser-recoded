/**
 * Quick match the way players go through it, from the queue to the podium: who
 * gets whom and how soon, whole matches in Klasyk and Blitz, everything somebody
 * can do in the middle of one, and the bot for a player nobody came for.
 *
 * It looks at what the clients are sent and at what is in the database
 * afterwards, never into the server's memory. The rare cases, and the ones that
 * need a look inside, are in quickPairingHeadless.ts and quickRatingHeadless.ts.
 *
 * Runs in real time, about 70 s: the bot offer takes 25 s, a match with a
 * rematch over a minute. Whatever can happen side by side does.
 *
 * Makes its own accounts (quickplay-1, quickplay-2, ...) and removes them with
 * all they left behind. Panoramas come from a fixture. Local databases only.
 *
 *   set -a; . ./.env.local; set +a; npx tsx lib/socket/dev/quickMatchHeadless.ts
 */
import { createServer } from 'http'
import type { AddressInfo } from 'net'
import { io as connectClient, type Socket } from 'socket.io-client'
import { encode } from 'next-auth/jwt'
import { closestBot } from '@/lib/bots/roster'
import { prisma } from '@/lib/prisma'
import { getSocketIO } from '@/lib/socket'
import type { PlayerFinalResult, QuickMatchMode, SyncStatePayload } from '@/lib/versusTypes'
import { check, eq, failureCount } from '../modes/dev/fixtures'
import { panoramaSource } from '../panoramaPool'

const PREFIX = 'quickplay-'
const PANO = { x: 1000, y: 1000, floor: 3, validFloors: '[]' }
/** Runs once, while the server picks the panoramas of the next match. */
let duringNextPick: (() => Promise<void>) | undefined
panoramaSource.pick = async (n) => {
  const interrupt = duringNextPick
  duringNextPick = undefined
  await interrupt?.()
  return Array.from({ length: n }, (_, i) => i + 1)
}
panoramaSource.load = async (id) => ({ id, ...PANO })

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/* ── Players ─────────────────────────────────────────────────────────── */

interface Standing { quickRating: number; quickRatedMatches: number; versusWins: number; gamesPlayed: number }
interface Start { quickRating?: number; quickRatedMatches?: number; botElo?: number; botMatchesPlayed?: number }

class Player {
  readonly log: { name: string; args: unknown[] }[] = []
  private wake: Array<() => void> = []
  socket!: Socket
  /** What this player does when a round opens. */
  onRound: (round: number) => unknown = () => {}
  /** What the database must say about them at the end; unchanged if not set. */
  ends: Partial<Standing> = {}

  constructor(readonly id: number, readonly name: string, readonly started: Standing) {}

  /** A new tab, or a reload: another connection of the same account. */
  async connect(): Promise<this> {
    const token = await encode({ token: { id: String(this.id), sub: String(this.id), name: this.name }, secret, salt: 'authjs.session-token' })
    this.socket = connectClient(url, {
      path: '/api/socket', transports: ['websocket'], extraHeaders: { cookie: `authjs.session-token=${token}` }, forceNew: true, reconnectionDelay: 300,
    })
    this.socket.onAny((name: string, ...args: unknown[]) => {
      this.log.push({ name, args })
      if (name === 'game_started') void this.onRound((args[0] as { roundNumber: number }).roundNumber)
      for (const w of this.wake.splice(0)) w()
    })
    await new Promise<void>((resolve, reject) => { this.socket.once('connect', () => resolve()); this.socket.once('connect_error', reject) })
    return this
  }

  count(name: string): number { return this.log.filter((e) => e.name === name).length }
  last<T>(name: string): T | undefined { return this.log.filter((e) => e.name === name).at(-1)?.args[0] as T | undefined }
  /** Waits until this event has come `times` times in all. */
  async sees(name: string, times = 1, timeoutMs = 60_000): Promise<void> {
    const deadline = performance.now() + timeoutMs
    while (this.count(name) < times) {
      const left = deadline - performance.now()
      if (left <= 0) throw new Error(`${this.name}: no ${name} (${times}) in ${timeoutMs} ms`)
      await new Promise<void>((r) => { const t = setTimeout(r, left); this.wake.push(() => { clearTimeout(t); r() }) })
    }
  }
  ack<T extends unknown[]>(event: string, ...args: unknown[]): Promise<T> {
    return new Promise((r) => this.socket.emit(event, ...args, (...x: unknown[]) => r(x as T)))
  }

  get code(): string { return this.last<{ roomCode: string }>('quickMatch:found')?.roomCode ?? '' }
  async queue(mode: QuickMatchMode = 'standard'): Promise<void> {
    const before = this.count('quickMatch:queueCount')
    this.socket.emit('quickMatch:join', { mode })
    await this.sees('quickMatch:queueCount', before + 1)
  }
  leave(): void { this.socket.emit('leave_room') }
  /** Guesses this many pixels away from the spot. 0 is a full score. */
  shoot(dx: number): void { this.socket.emit('submit_guess', { guessedX: PANO.x + dx, guessedY: PANO.y, guessedFloor: PANO.floor }) }
  aims(dx: number): void { this.onRound = () => this.shoot(dx) }

  /** The connection breaks and socket.io finds its way back by itself. */
  async blip(): Promise<void> {
    const back = new Promise<void>((r) => this.socket.once('connect', () => r()))
    this.socket.io.engine.close()
    await back
    check(this.socket.recovered, `${this.name}: the server knows the connection again`)
    check((await this.rejoin())[0], `${this.name}: the seat is still theirs`)
  }
  /** Closes the tab: no goodbye, and nobody comes back. */
  closeTab(): void { this.socket.io.reconnection(false); this.socket.io.engine.close() }
  /** Reloads the page and picks up where the match is, as the versus page does. */
  async reload(): Promise<void> {
    this.closeTab()
    await sleep(700)
    await this.connect()
    check((await this.rejoin())[0], `${this.name}: gets the seat back after a reload`)
    const [state] = await this.ack<[SyncStatePayload | null]>('sync_state')
    if (state?.round && !state.round.hasGuessed) void this.onRound(state.round.roundNumber)
  }
  private rejoin(): Promise<[boolean, string?]> { return this.ack('rejoin_room', this.last('seat_token')) }
}

let secret = ''
let url = ''
const everybody: Player[] = []
let made = 0

/** A new account with these numbers, signed in. */
async function player(start: Start = {}): Promise<Player> {
  const name = `${PREFIX}${++made}`
  const { id, ...started } = await prisma.user.create({
    data: { username: name, email: `${name}@example.com`, passwordHash: 'x', ...start },
    select: { id: true, quickRating: true, quickRatedMatches: true, versusWins: true, gamesPlayed: true },
  })
  const p = new Player(id, name, started)
  everybody.push(p)
  return p.connect()
}
const level = (quickRating: number, quickRatedMatches = 0) => player({ quickRating, quickRatedMatches })

/** What the table must hold for each room at the end: one row, or none. */
const rooms: Array<{ what: string; code: string; row: object[] }> = []
function counts(what: string, code: string, gamemode: QuickMatchMode, winner: Player, loser: Player, how: 'won' | 'left' = 'won'): void {
  // Player A of a row is the older account.
  const [a, b] = winner.id < loser.id ? [winner, loser] : [loser, winner]
  const result = `${(how === 'won' ? winner : loser) === a ? 'a' : 'b'}_${how}`
  const change = (p: Player) => [p.started.quickRating, p.ends.quickRating]
  rooms.push({ what, code, row: [{ result, gamemode, a: change(a), b: change(b) }] })
}
function countsNot(what: string, code: string): void { rooms.push({ what, code, row: [] }) }

const podium = (seenBy: Player) => seenBy.last<PlayerFinalResult[]>('game_finished')?.map((r) => r.username)
const scores = (seenBy: Player) => seenBy.last<PlayerFinalResult[]>('game_finished')?.map((r) => r.totalScore)

/** `a` waits, `b` comes: both are in one room, and nobody waited for it. */
async function meetAtOnce(a: Player, b: Player, mode: QuickMatchMode = 'standard'): Promise<string> {
  const before = [a.count('quickMatch:found'), b.count('quickMatch:found')]
  await a.queue(mode)
  const from = performance.now()
  b.socket.emit('quickMatch:join', { mode })
  await Promise.all([a.sees('quickMatch:found', before[0] + 1, 5_000), b.sees('quickMatch:found', before[1] + 1, 5_000)])
  const took = performance.now() - from
  check(took < 1_000, `${a.name} and ${b.name} are close: at once (${Math.round(took)} ms)`)
  eq(a.code, b.code, `${a.name} and ${b.name}: one room`)
  return a.code
}

/* ── Cases ───────────────────────────────────────────────────────────── */

/** Matches that go on while the queue is used for the next case. */
const playing: Promise<void>[] = []
function meanwhile(what: string, match: () => Promise<void>): void {
  playing.push(match().then(() => console.log(`  played: ${what}`), (e) => check(false, `${what}: ${e instanceof Error ? e.message : e}`)))
}

async function twoQueues(): Promise<void> {
  console.log('- two modes: same level, but they do not meet')
  const [klasyk, blitz] = await Promise.all([level(1040, 20), level(1000)])
  await klasyk.queue()
  await blitz.queue('blitz')
  await sleep(1_500)
  eq([klasyk.count('quickMatch:found'), blitz.count('quickMatch:found')], [0, 0], 'one in Klasyk, one in Blitz: both wait')
  eq([klasyk.last('quickMatch:queueCount'), blitz.last('quickMatch:queueCount')], [1, 1], 'each sees one player in their queue')

  const [klasyk2, blitz2] = await Promise.all([level(1100, 20), level(1090, 15)])
  const found = [klasyk, klasyk2, blitz, blitz2].map((p) => p.sees('quickMatch:found', 1, 1_000))
  klasyk2.socket.emit('quickMatch:join', { mode: 'standard' })
  blitz2.socket.emit('quickMatch:join', { mode: 'blitz' })
  await Promise.all(found)
  eq([klasyk.code === klasyk2.code, blitz.code === blitz2.code, klasyk.code === blitz.code], [true, true, false], 'then each gets the one from their own queue, at once')

  meanwhile('Klasyk to the end', async () => {
    klasyk.aims(0)
    klasyk2.aims(400)
    await Promise.all([klasyk.sees('game_finished'), klasyk2.sees('game_finished')])
    eq([klasyk.count('round_results'), podium(klasyk)], [5, [klasyk.name, klasyk2.name]], 'Klasyk: five rounds, the better one on top')
    // 60 points below, both past their first 15 matches (K 24): +14.05 and three quarters of that.
    klasyk.ends = { quickRating: 1054, quickRatedMatches: 21, versusWins: 1, gamesPlayed: 1 }
    klasyk2.ends = { quickRating: 1089, quickRatedMatches: 21, gamesPlayed: 1 }
    counts('Klasyk to the end', klasyk.code, 'standard', klasyk, klasyk2)
  })
  meanwhile('Blitz to the end, and a whole rematch', async () => {
    blitz.aims(500)
    blitz2.aims(0)
    await Promise.all([blitz.sees('game_finished'), blitz2.sees('game_finished')])
    eq(podium(blitz), [blitz2.name, blitz.name], 'Blitz: the better one on top')
    // The favourite wins: K 24 for him, K 32 and three quarters for the new one.
    blitz.ends = { quickRating: 991, quickRatedMatches: 1, versusWins: 1, gamesPlayed: 2 }
    blitz2.ends = { quickRating: 1099, quickRatedMatches: 16, versusWins: 1, gamesPlayed: 2 }
    counts('Blitz to the end counts, its rematch does not', blitz.code, 'blitz', blitz2, blitz)
    // Both stay and press Gotowy. The other one wins this time.
    blitz.aims(0)
    blitz2.aims(500)
    await sleep(500)
    blitz.socket.emit('set_ready', true)
    blitz2.socket.emit('set_ready', true)
    await Promise.all([blitz.sees('game_finished', 2), blitz2.sees('game_finished', 2)])
    eq(podium(blitz), [blitz.name, blitz2.name], 'the rematch is played and has its own winner')
  })
}

async function closedWhilePairing(): Promise<void> {
  console.log('- one closes the tab in the middle of pairing')
  const [a, b, c] = await Promise.all([level(1000), level(1000), level(1050)])
  await a.queue()
  const interrupted = new Promise<void>((resolve, reject) => {
    duringNextPick = async () => {
      b.closeTab()
      await c.queue()
      await sleep(200)
      resolve()
    }
    setTimeout(() => reject(new Error('nobody was paired')), 5_000)
  })
  b.socket.emit('quickMatch:join', { mode: 'standard' })
  await interrupted
  await Promise.all([a, c].map((p) => p.sees('quickMatch:found', 1, 2_000)))
  eq([a.code === c.code, b.count('quickMatch:found')], [true, 0], 'the next in the queue takes the place')
  await a.sees('lobby_countdown')
  eq(a.last<{ players: { username: string }[] }>('room_updated')?.players.map((p) => p.username), [a.name, c.name], 'and there is no empty seat')
  countsNot('both left the lobby', a.code)
  a.leave()
  c.leave()
}

/** The Klasyk queue, one case after the other. */
async function klasykQueue(): Promise<void> {
  // Lobby leave, and the one who stayed queues again.
  const [quitter, stayed, next] = await Promise.all([level(1000), level(1000), level(1000)])
  const lobby = await meetAtOnce(quitter, stayed)
  countsNot('one left the lobby', lobby)
  await sleep(1_000)
  quitter.leave()
  await stayed.sees('lobby_countdown_cancelled', 1, 2_000)
  eq(stayed.count('game_started'), 0, 'one leaves the lobby: no match')
  stayed.leave()
  const second = await meetAtOnce(stayed, next)
  check(second !== lobby, 'the other one queues again and gets somebody new')
  meanwhile('leaves in round 2, while ahead', async () => {
    stayed.onRound = (n) => { if (n === 1) stayed.shoot(0); else stayed.leave() }
    next.aims(600)
    await next.sees('game_finished')
    eq([next.count('round_results'), podium(next)], [2, [next.name]], 'the match ends there')
    stayed.ends = { quickRating: 988, quickRatedMatches: 1 }
    next.ends = { quickRating: 1016, quickRatedMatches: 1, versusWins: 1, gamesPlayed: 1 }
    counts('left in round 2', second, 'standard', next, stayed, 'left')
  })

  const [shaky, steady] = await Promise.all([level(1000), level(1000)])
  const code = await meetAtOnce(steady, shaky)
  meanwhile('loses the connection, reloads the page, and wins', async () => {
    let back: Promise<unknown> = Promise.resolve()
    shaky.onRound = (n) => {
      if (n === 3) {
        shaky.aims(0)
        back = shaky.reload()
        return
      }
      shaky.shoot(0)
      if (n === 2) back = shaky.blip()
    }
    // Waits for them, or the round would be over without their guess.
    steady.onRound = async () => { await sleep(100); await back; await sleep(300); steady.shoot(300) }
    await Promise.all([shaky.sees('game_finished'), steady.sees('game_finished')])
    eq([podium(steady), scores(steady)], [[shaky.name, steady.name], scores(shaky)], 'the one who dropped twice still wins')
    eq(steady.count('round_results'), 5, 'and no round was lost')
    shaky.ends = { quickRating: 1016, quickRatedMatches: 1, versusWins: 1, gamesPlayed: 1 }
    steady.ends = { quickRating: 988, quickRatedMatches: 1, gamesPlayed: 1 }
    counts('dropped and came back', code, 'standard', shaky, steady)
  })

  const [one, two] = await Promise.all([level(1000), level(1000)])
  const both = await meetAtOnce(one, two)
  meanwhile('both leave at the same moment', async () => {
    await Promise.all([one.sees('game_started'), two.sees('game_started')])
    one.leave()
    two.leave()
    await sleep(1_500)
    // Which of the two messages the server reads first decides who left whom.
    const row = await prisma.quickRatedMatch.findFirst({ where: { roomCode: both } })
    const [out, last] = (row?.result === 'a_left') === (one.id < two.id) ? [one, two] : [two, one]
    out.ends = { quickRating: 988, quickRatedMatches: 1 }
    last.ends = { quickRating: 1016, quickRatedMatches: 1 }
    counts('both left: once, against the first one out', both, 'standard', last, out, 'left')
  })

  console.log('- 1000 points apart')
  const [weak, strong] = await Promise.all([level(900), level(1900)])
  const from = performance.now()
  await weak.queue()
  await strong.queue()
  await Promise.all([weak.sees('quickMatch:found', 1, 25_000), strong.sees('quickMatch:found', 1, 25_000)])
  const waited = performance.now() - from
  check(waited >= 14_900 && waited < 17_500, `they meet after 15 s (${Math.round(waited)} ms)`)
  eq(weak.code, strong.code, 'in one room')
  eq([weak.count('quickMatch:noOpponent'), strong.count('quickMatch:noOpponent')], [0, 0], 'and neither was offered a bot')
  meanwhile('the strong one leaves in round 1', async () => {
    await strong.sees('game_started')
    strong.leave()
    await weak.sees('game_finished')
    weak.ends = { quickRating: 932, quickRatedMatches: 1, versusWins: 1, gamesPlayed: 1 }
    strong.ends = { quickRating: 1876, quickRatedMatches: 1 }
    counts('1000 points apart, the strong one left', weak.code, 'standard', weak, strong, 'left')
  })

  console.log('- alone in Klasyk, has played bots before')
  const alone = await player({ quickRating: 1900, botElo: 500, botMatchesPlayed: 3 })
  const queued = performance.now()
  await alone.queue()
  await botOffer(alone, queued, closestBot(500).key)
  const late = await level(2400)
  late.socket.emit('quickMatch:join', { mode: 'standard' })
  await Promise.all([alone, late].map((p) => p.sees('quickMatch:found', 1, 1_000)))
  eq(alone.code, late.code, 'and is still in the queue: a real opponent turns up after the offer')
  countsNot('met after the bot offer, left the lobby', alone.code)
  alone.leave()
  late.leave()
}

/** Waits until the bot sheet opens for somebody who is in the queue since `from`. */
async function botOffer(p: Player, from: number, bot: string): Promise<void> {
  await p.sees('quickMatch:noOpponent', 1, 30_000)
  const waited = performance.now() - from
  check(waited >= 24_900 && waited < 26_500, `the offer comes after 25 s (${Math.round(waited)} ms)`)
  eq(p.last('quickMatch:noOpponent'), { suggestedBotKey: bot, waitedMs: 25_000 }, `${p.name}: a bot of their level`)
}

/** The Blitz queue: three players, and the one left over takes the bot. */
async function blitzQueue(): Promise<void> {
  console.log('- three in Blitz')
  const [first, second, third] = await Promise.all([player({ quickRating: 1900 }), level(2150), level(2130)])
  const from = performance.now()
  await first.queue('blitz')
  await second.queue('blitz')
  await third.queue('blitz')
  await Promise.all([second, third].map((p) => p.sees('quickMatch:found', 1, 1_000)))
  eq([second.code === third.code, first.count('quickMatch:found')], [true, 0], 'the closest two play, the third one waits')
  countsNot('two of three, left the lobby', second.code)
  second.leave()
  third.leave()

  await botOffer(first, from, closestBot(1900).key)
  console.log('- never played a bot: takes the one offered')
  const [ok, code] = await first.ack<[boolean, string]>('bot_match:start', { botKey: closestBot(1900).key, rounds: 1, gamemode: 'standard' })
  check(ok, 'the bot match opens')
  first.aims(0)
  first.socket.emit('set_ready', true)
  await first.sees('game_finished')
  first.leave()
  const bot = await prisma.user.findUniqueOrThrow({ where: { id: first.id }, select: { botElo: true, botMatchesPlayed: true } })
  eq([bot.botMatchesPlayed, bot.botElo !== 1000], [1, true], 'the bot ladder moves')
  countsNot('a bot match', code)
}

/* ── What it left in the database ────────────────────────────────────── */

async function audit(): Promise<void> {
  console.log('- the database')
  for (const { what, code, row } of rooms) {
    const rows = await prisma.quickRatedMatch.findMany({ where: { roomCode: code } })
    eq(rows.map((r) => ({ result: r.result, gamemode: r.gamemode, a: [r.ratingABefore, r.ratingAAfter], b: [r.ratingBBefore, r.ratingBAfter] })) as object[], row, what)
  }
  for (const p of everybody) {
    const now = await prisma.user.findUniqueOrThrow({ where: { id: p.id }, select: { quickRating: true, quickRatedMatches: true, versusWins: true, gamesPlayed: true } })
    eq(now, { ...p.started, ...p.ends }, `${p.name} at the end`)
    // By the names of the fields: a socket id can spell "Elo" by chance.
    const told = new Set<string>()
    JSON.stringify(p.log.filter((e) => !e.name.startsWith('bot_match:')), (key, value) => {
      if (/rating|elo(?!ad)|matchRef/i.test(key)) told.add(key)
      return value
    })
    eq([...told], [], `${p.name} hears nothing about a rating`)
  }
}

/** All accounts of this script, also those of a run that was cut off. */
async function cleanUp(): Promise<void> {
  const ids = (await prisma.user.findMany({ where: { username: { startsWith: PREFIX } }, select: { id: true } })).map((u) => u.id)
  const userId = { in: ids }
  await prisma.room.deleteMany({ where: { OR: [{ hostId: userId }, { code: { in: rooms.map((r) => r.code) } }] } })
  await prisma.userQuest.deleteMany({ where: { userId } })
  await prisma.notification.deleteMany({ where: { userId } })
  // The rest (rated matches, bot matches, streak days, mode stats) goes with the account.
  await prisma.user.deleteMany({ where: { id: userId } })
}

async function main(): Promise<void> {
  secret = process.env.AUTH_SECRET ?? ''
  if (!secret) throw new Error('AUTH_SECRET is not set')
  await cleanUp()
  const server = createServer((_req, res) => { res.statusCode = 404; res.end() })
  const io = getSocketIO(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  try {
    await twoQueues()
    await closedWhilePairing()
    console.log('- one after the other through the Klasyk queue, and through Blitz')
    await Promise.all([klasykQueue(), blitzQueue()])
    await Promise.all(playing)
    await sleep(500)
    await audit()
  } finally {
    for (const p of everybody) p.leave()
    await sleep(500)
    for (const p of everybody) p.socket.disconnect()
    io?.close()
    server.close()
    await cleanUp()
  }
  const ids = everybody.map((p) => p.id)
  eq(await prisma.quickRatedMatch.count({ where: { OR: [{ playerAId: { in: ids } }, { playerBId: { in: ids } }] } }), 0, 'nothing is left behind')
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
    console.log(n > 0 ? `quickMatchHeadless: ${n} failures` : `quickMatchHeadless: OK in ${Math.round((performance.now() - t0) / 1000)} s`)
    process.exit(n > 0 ? 1 : 0)
  })
