/**
 * Every versus mode, played over real sockets against an in-process server.
 *
 * Starts a bare http server with the versus Socket.IO server on it (no Next,
 * no build), signs session cookies for local test accounts with AUTH_SECRET
 * the way Auth.js does, connects one socket.io client per account and plays
 * scripted matches: create or queue, join, pick classes, ready up, guess
 * (perfect, off by a set distance, wrong floor, not at all), reconnect
 * mid-round, and checks round_results and game_finished in each mode's terms.
 *
 * Needs the local database (.env.local) with users 2-8, and writes to it like
 * a real match would: match payouts to those test users, a BotMatch row, Room
 * rows. Panoramas come from the local table even when none is active (the
 * pick is swapped through panoramaSource; nothing is written to Panorama).
 *
 *   set -a; . ./.env.local; set +a; npx tsx lib/socket/modes/dev/headless.ts
 */
import { createServer } from 'http'
import type { AddressInfo } from 'net'
import { io as connectClient, type Socket } from 'socket.io-client'
import { encode } from 'next-auth/jwt'
import { prisma } from '@/lib/prisma'
import { getSocketIO } from '@/lib/socket'
import type {
  MatchSummary,
  PlayerFinalResult,
  RoomState,
  RoundResultsPayload,
  SyncStatePayload,
} from '@/lib/versusTypes'
import { panoramaSource } from '../../panoramaPool'
import { rooms } from '../../roomState'
import { check, eq, failureCount } from './fixtures'

/* ── Clients ──────────────────────────────────────────────────────────── */

type Ev = { name: string; args: unknown[] }

class Client {
  readonly log: Ev[] = []
  private wake: Array<() => void> = []
  socket!: Socket
  seatToken?: string
  constructor(readonly id: number, readonly username: string, private readonly cookie: string) {}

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
      if (name === 'seat_token') this.seatToken = (args[0] as { seatToken: string }).seatToken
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

  async waitFor<T extends unknown[] = unknown[]>(name: string, since: number, pred: (...args: T) => boolean = () => true, timeoutMs = 45_000): Promise<{ args: T; index: number }> {
    const deadline = Date.now() + timeoutMs
    for (;;) {
      for (let i = since; i < this.log.length; i++) {
        const e = this.log[i]
        if (e.name === name && pred(...(e.args as T))) return { args: e.args as T, index: i }
      }
      const left = deadline - Date.now()
      if (left <= 0) throw new Error(`${this.username}: no ${name} within ${timeoutMs} ms`)
      await new Promise<void>((resolve) => {
        const t = setTimeout(resolve, left)
        this.wake.push(() => { clearTimeout(t); resolve() })
      })
    }
  }

  ack<T extends unknown[]>(event: string, ...args: unknown[]): Promise<T> {
    return new Promise((resolve) => this.socket.emit(event, ...args, (...r: unknown[]) => resolve(r as T)))
  }

  lastRoom(): RoomState | undefined {
    for (let i = this.log.length - 1; i >= 0; i--) if (this.log[i].name === 'room_updated') return this.log[i].args[0] as RoomState
    return undefined
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/* ── A scripted match ─────────────────────────────────────────────────── */

/** dx: pixels east of the spot (530 - dx points past the 30 px radius); null: no guess. */
type Shot = { dx: number; wrongFloor?: boolean; delayMs?: number } | null

interface Played {
  rounds: RoundResultsPayload[]
  final: PlayerFinalResult[]
  summary?: MatchSummary
  finishId?: string
}

async function playMatch(
  code: string,
  watcher: Client,
  seats: () => Client[],
  plan: (round: number, username: string) => Shot,
  hooks: { beforeGuess?: (round: number) => Promise<void>; afterResults?: (round: number, r: RoundResultsPayload) => Promise<void> } = {},
): Promise<Played> {
  const rounds: RoundResultsPayload[] = []
  let since = watcher.mark()
  for (let round = 1; round <= 50; round++) {
    const started = await watcher.waitFor<[{ roundNumber: number }]>('game_started', since, (d) => d.roundNumber === round)
    since = started.index + 1
    await hooks.beforeGuess?.(round)
    const room = rooms.get(code)
    if (!room?.currentPanoramaId) throw new Error(`${code}: no panorama in round ${round}`)
    const pano = await panoramaSource.load(room.currentPanoramaId)
    if (!pano) throw new Error('panorama vanished')
    await Promise.all(seats().map(async (c) => {
      const shot = plan(round, c.username)
      if (!shot) return
      if (shot.delayMs) await sleep(shot.delayMs)
      const floor = shot.wrongFloor ? (pano.floor === 1 ? 2 : 1) : pano.floor
      c.socket.emit('submit_guess', { guessedX: pano.x + shot.dx, guessedY: pano.y, guessedFloor: floor, guessedBuilding: pano.building })
    }))
    const res = await watcher.waitFor<[RoundResultsPayload]>('round_results', since)
    since = res.index + 1
    rounds.push(res.args[0])
    await hooks.afterResults?.(round, res.args[0])
    if (res.args[0].final) break
  }
  const fin = await watcher.waitFor<[PlayerFinalResult[], MatchSummary | undefined, string | undefined]>('game_finished', since, () => true, 30_000)
  return { rounds, final: fin.args[0], summary: fin.args[1], finishId: fin.args[2] }
}

async function createRoom(host: Client, settings: Record<string, unknown>): Promise<string> {
  const [code, err] = await host.ack<[string | null, string?]>('create_room', settings)
  if (!code) throw new Error(`create_room: ${err}`)
  return code
}

async function join(c: Client, code: string): Promise<void> {
  const [ok, err] = await c.ack<[boolean, string?]>('join_room', { roomCode: code })
  if (!ok) throw new Error(`${c.username} join_room: ${err}`)
}

async function readyAll(clients: Client[]): Promise<void> {
  for (const c of clients) c.socket.emit('set_ready', true)
}

async function leaveAll(clients: Client[]): Promise<void> {
  for (const c of clients) c.socket.emit('leave_room')
  await sleep(200)
}

function row(r: RoundResultsPayload, username: string) {
  const found = r.results.find((x) => x.username === username)
  if (!found) throw new Error(`no row for ${username}`)
  return found
}

function fin(p: Played, username: string): PlayerFinalResult {
  const found = p.final.find((x) => x.username === username)
  if (!found) throw new Error(`no final row for ${username}`)
  return found
}

function section(name: string): () => void {
  const before = failureCount()
  const t0 = Date.now()
  console.log(`- ${name}`)
  return () => console.log(`  ${failureCount() === before ? 'ok' : 'FAIL'} (${Math.round((Date.now() - t0) / 1000)} s)`)
}

/* ── Main ─────────────────────────────────────────────────────────────── */

async function main(): Promise<void> {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET is not set: source .env.local first')

  // Panoramas from the local table whatever their isActive, without writing.
  const pool = (await prisma.panorama.findMany({ where: { NOT: { x: 0, y: 0 } }, select: { id: true } })).map((p) => p.id)
  if (pool.length < 12) throw new Error('need at least 12 panoramas in the local table')
  panoramaSource.pick = async (n, exclude) => {
    const free = pool.filter((id) => !exclude.includes(id))
    for (let i = free.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[free[i], free[j]] = [free[j], free[i]]
    }
    return free.slice(0, n)
  }

  const server = createServer((_req, res) => { res.statusCode = 404; res.end() })
  const io = getSocketIO(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  const users = await prisma.user.findMany({ where: { id: { in: [2, 3, 4, 5, 6, 7, 8] } }, select: { id: true, username: true } })
  const byId = new Map(users.map((u) => [u.id, u]))
  const clients = new Map<number, Client>()
  for (const id of [2, 3, 4, 5, 6, 7, 8]) {
    const u = byId.get(id)
    if (!u) throw new Error(`user ${id} missing`)
    const token = await encode({ token: { id: String(u.id), sub: String(u.id), name: u.username }, secret, salt: 'authjs.session-token' })
    const c = new Client(u.id, u.username, `authjs.session-token=${token}`)
    await c.connect(url)
    clients.set(id, c)
  }
  const C = (id: number) => clients.get(id)!
  const name = (id: number) => C(id).username

  /* Klasyk, with a reload mid-round. */
  {
    const done = section('standard: two players, a reload mid-round')
    const [a, b] = [C(3), C(6)]
    const code = await createRoom(a, { gamemode: 'standard', rounds: 2, timePerRound: 60, maxPlayers: 4 })
    await join(b, code)
    let current = [a, b]
    readyAll(current)
    const played = await playMatch(code, a, () => current, (_r, u) => (u === a.username ? { dx: 0 } : { dx: 130 }), {
      beforeGuess: async (round) => {
        if (round !== 2) return
        // b reloads: the old socket drops, a new one reclaims the seat.
        const token = b.seatToken!
        b.socket.disconnect()
        await sleep(300)
        const cookie = (b as unknown as { cookie: string }).cookie
        const b2 = new Client(b.id, b.username, cookie)
        await b2.connect(url)
        const [ok] = await b2.ack<[boolean]>('rejoin_room', { roomCode: code, seatToken: token })
        check(ok, 'rejoin_room ok')
        const [state] = await b2.ack<[SyncStatePayload | null]>('sync_state')
        eq([state?.round?.roundNumber, state?.round?.hasGuessed, state?.round?.gamemode], [2, false, 'standard'], 'sync_state puts the reloaded seat back in round 2')
        clients.set(6, b2)
        current = [a, b2]
      },
    })
    eq(played.rounds.map((r) => r.mode?.gamemode), ['standard', 'standard'], 'round_results carry the mode')
    eq([fin(played, name(3)).totalScore, fin(played, name(6)).totalScore], [1000, 800], 'totals')
    eq([fin(played, name(3)).won, fin(played, name(6)).won], [true, false], 'won flags')
    eq(played.summary?.winners, [name(3)], 'summary winner')
    // A reload on the podium: sync_state hands the podium back, same id.
    check(typeof played.finishId === 'string' && played.finishId.length > 0, 'game_finished carries a finishId')
    {
      const old = current[1]
      const seat = Array.from(rooms.get(code)?.players.values() ?? []).find((p) => p.username === old.username)
      old.socket.disconnect()
      await sleep(300)
      const b3 = new Client(old.id, old.username, (old as unknown as { cookie: string }).cookie)
      await b3.connect(url)
      const [ok] = await b3.ack<[boolean]>('rejoin_room', { roomCode: code, seatToken: seat?.seatToken })
      check(ok, 'rejoin_room on the podium ok')
      const [state] = await b3.ack<[SyncStatePayload | null]>('sync_state')
      eq(
        [state?.finished?.id, state?.finished?.results.map((r) => r.username), state?.finished?.summary?.winners],
        [played.finishId, [name(3), name(6)], [name(3)]],
        'sync_state on the podium replays it',
      )
      clients.set(6, b3)
      current = [a, b3]
    }
    await leaveAll(current)
    done()
  }

  /* Quick match: Blitz and Klasyk queues do not mix. */
  {
    const done = section('quick match: blitz queue, speed factor on the server clock')
    const [a, b, c, d] = [C(3), C(6), C(7), C(4)]
    const mc = c.mark()
    c.socket.emit('quickMatch:join', {})
    await c.waitFor<[number]>('quickMatch:queueCount', mc, (n) => n === 1)
    const ma = a.mark()
    a.socket.emit('quickMatch:join', { mode: 'blitz' })
    await a.waitFor<[number]>('quickMatch:queueCount', ma, (n) => n === 1)
    const mb = b.mark()
    b.socket.emit('quickMatch:join', { mode: 'blitz' })
    const found = await a.waitFor<[{ roomCode: string }]>('quickMatch:found', ma)
    await b.waitFor('quickMatch:found', mb)
    await sleep(300)
    check(!c.log.slice(mc).some((e) => e.name === 'quickMatch:found'), 'the Klasyk player was not pulled into Blitz')
    const code = found.args[0].roomCode
    const room = rooms.get(code)!
    eq([room.kind, room.settings.gamemode, room.settings.timePerRound, room.settings.guessStress], ['quick', 'blitz', 20, false], 'blitz quick room settings')
    const played = await playMatch(code, a, () => [a, b], (round, u) => (u === a.username ? { dx: 0 } : { dx: 0, delayMs: round === 1 ? 6000 : 0 }))
    const r1 = played.rounds[0]
    check((row(r1, a.username).timeFactor ?? 0) > 0.95, `instant guess keeps ~×1 (got ${row(r1, a.username).timeFactor})`)
    const slow = row(r1, b.username).timeFactor ?? 0
    check(slow > 0.7 && slow < 0.9, `a 6 s guess is ~×0.85 (got ${slow})`)
    eq(row(r1, b.username).baseScore, 500, 'baseScore 500')
    eq(row(r1, b.username).score, Math.round(500 * slow), 'score = base × factor')
    eq(r1.mode?.blitz?.roundSeconds, 20, 'mode info')
    await leaveAll([a, b])
    // The waiting Klasyk player now pairs with the next Klasyk player.
    const md = d.mark()
    d.socket.emit('quickMatch:join')
    const f2 = await d.waitFor<[{ roomCode: string }]>('quickMatch:found', md)
    eq(rooms.get(f2.args[0].roomCode)?.settings.gamemode, 'standard', 'Klasyk queue pairs Klasyk')
    await leaveAll([c, d])
    done()
  }

  /* Utrata HP. */
  {
    const done = section('health_loss: threshold, HP lost, knocked out')
    const [a, b, c] = [C(3), C(6), C(7)]
    const code = await createRoom(a, { gamemode: 'health_loss', rounds: 2, startHp: 250, timePerRound: 60, maxPlayers: 4 })
    await join(b, code); await join(c, code)
    readyAll([a, b, c])
    const played = await playMatch(code, a, () => [a, b, c], (round, u) => {
      if (u === a.username) return { dx: 0 }
      if (u === b.username) return round === 1 ? { dx: 600 } : null
      return round === 1 ? { dx: 230 } : { dx: 300 }
    })
    const [r1, r2] = played.rounds
    eq([r1.mode?.hpThreshold, r2.mode?.hpThreshold], [250, 280], 'thresholds 250, 280')
    eq([row(r1, b.username).hpLost, row(r1, b.username).eliminatedNow, row(r1, b.username).hp], [250, true, 0], 'b out in round 1')
    eq([row(r2, c.username).hpLost, row(r2, c.username).hp], [50, 200], 'c loses 50 in round 2')
    eq(played.final.map((f) => f.username), [a.username, c.username, b.username], 'final order')
    await leaveAll([a, b, c])
    done()
  }

  /* Najlepszy wynik. */
  {
    const done = section('best_score: the lowest round score goes out')
    const [a, b, c] = [C(3), C(6), C(7)]
    const code = await createRoom(a, { gamemode: 'best_score', rounds: 0, timePerRound: 60, maxPlayers: 4 })
    await join(b, code); await join(c, code)
    readyAll([a, b, c])
    const played = await playMatch(code, a, () => [a, b, c], (_r, u) => (u === a.username ? { dx: 0 } : u === b.username ? { dx: 130 } : { dx: 230 }))
    eq(played.rounds.map((r) => r.mode?.eliminated), [[c.username], [b.username]], 'one out per round')
    eq(played.summary?.winners, [a.username], 'last one standing wins')
    await leaveAll([a, b, c])
    done()
  }

  /* Pojedynek, between people. */
  {
    const done = section('duel: two seats, the weaker side loses the difference')
    const [a, b, c] = [C(3), C(6), C(7)]
    const code = await createRoom(a, { gamemode: 'duel', rounds: 0, startHp: 250, timePerRound: 60, maxPlayers: 8 })
    eq(rooms.get(code)?.settings.maxPlayers, 2, 'a duel room has two seats')
    await join(b, code)
    const [ok, err] = await c.ack<[boolean, string?]>('join_room', { roomCode: code })
    eq([ok, err], [false, 'Pokój pełny'], 'a third player is turned away')
    readyAll([a, b])
    const played = await playMatch(code, a, () => [a, b], (_r, u) => (u === a.username ? { dx: 0 } : { dx: 200 }))
    eq(played.rounds[0].mode?.duel, { multiplier: 1, damage: 170, diff: 170, loser: b.username }, 'round 1 hit')
    eq(row(played.rounds[1], b.username).eliminatedNow, true, 'b out in round 2')
    eq([fin(played, a.username).rank, fin(played, a.username).won], [1, true], 'a wins')
    await leaveAll([a, b])
    done()
  }

  /* Pojedynek against a bot. */
  {
    const done = section('duel: against a roster bot, rated by HP')
    const h = C(4)
    const m = h.mark()
    const [ok, code] = await h.ack<[boolean, string]>('bot_match:start', { botKey: 'bekier', gamemode: 'duel', rounds: 2, timePerRound: 60 })
    check(ok, `bot_match:start ok (${code})`)
    eq([rooms.get(code)?.kind, rooms.get(code)?.settings.gamemode, rooms.get(code)?.settings.rounds], ['bot', 'duel', 2], 'bot duel settings')
    h.socket.emit('set_ready', true)
    const played = await playMatch(code, h, () => [h], () => ({ dx: 0 }))
    const settled = await h.waitFor<[{ result: string }]>('bot_match:settled', m, () => true, 15_000)
    check(['win', 'draw'].includes(settled.args[0].result), `a perfect human beats bekier (${settled.args[0].result})`)
    eq(played.rounds.every((r) => r.mode?.gamemode === 'duel'), true, 'duel rounds')
    await leaveAll([h])
    done()
  }

  /* Klasa na klasę. */
  {
    const done = section('class_teams: classes from the account, picked in the lobby, average decides')
    const [a, a2, p, q] = [C(3), C(8), C(2), C(5)]
    const code = await createRoom(a, { gamemode: 'class_teams', rounds: 2, timePerRound: 60, maxPlayers: 8 })
    await join(a2, code); await join(p, code); await join(q, code)
    await sleep(200)
    let state = a.lastRoom()!
    const seatOf = (u: string) => state.players.find((x) => x.username === u)!
    eq([seatOf(a.username).team, seatOf(a.username).teamLocked, seatOf(a2.username).team, seatOf(p.username).team], ['2B', true, '2B', null], 'GorkaAPI classes are locked in')
    eq(state.startBlocker, 'Każdy musi wybrać klasę.', 'start blocked until everyone has a class')
    eq(await a.ack('set_team', '3A'), [false, 'Grasz za swoją klasę (2B)'], 'a locked class cannot switch')
    eq(await q.ack('set_team', 'zz'), [false, 'Podaj klasę, np. 2B'], 'nonsense refused')
    eq(await p.ack('set_team', '3a'), [true], 'p picks 3A')
    eq(await q.ack('set_team', ' 3 A'), [true], 'q picks 3A')
    await sleep(200)
    state = a.lastRoom()!
    eq(state.startBlocker, null, 'two classes: can start')
    readyAll([a, a2, p, q])
    const played = await playMatch(code, a, () => [a, a2, p, q], (round, u) => (u === a2.username && round === 1 ? { dx: 600 } : { dx: 0 }))
    eq(played.rounds[0].mode?.teams?.map((t) => [t.team, t.roundScore, t.total]), [['3A', 500, 500], ['2B', 250, 250]], 'round 1 class averages')
    eq(played.summary?.teams?.map((t) => [t.team, t.total, t.rank]), [['3A', 1000, 1], ['2B', 750, 2]], 'final class table')
    eq([fin(played, p.username).won, fin(played, q.username).won, fin(played, a.username).won], [true, true, false], 'the whole of 3A wins')
    eq([fin(played, p.username).team, fin(played, a.username).team], ['3A', '2B'], 'final rows carry the class')
    await leaveAll([a, a2, p, q])
    done()
  }

  /* Razem na Węglarza. */
  {
    const done = section('coop: two people and Węglarz')
    const [a, b, c] = [C(2), C(5), C(7)]
    const code = await createRoom(a, { gamemode: 'coop', coopLevel: 'easy', rounds: 2, timePerRound: 60, maxPlayers: 2 })
    await sleep(100)
    const bot = a.lastRoom()!.players.find((x) => x.isBot)
    eq([bot?.botKey, bot?.ready], ['weglarz', true], 'Węglarz sits with the room')
    await join(b, code)
    eq(await c.ack('join_room', { roomCode: code }), [false, 'Pokój pełny'], 'maxPlayers counts people, Węglarz comes on top')
    readyAll([a, b])
    const played = await playMatch(code, a, () => [a, b], () => ({ dx: 0 }))
    const r1 = played.rounds[0]
    check(r1.mode?.coop && r1.mode.coop.teamScore === 500 && (r1.mode.coop.botScore ?? 501) <= 490, `round 1: team 500 against an easy Węglarz (${r1.mode?.coop?.botScore})`)
    check(r1.results.some((x) => x.isBot), 'his row is in the round results')
    eq(played.summary?.coop?.won, true, 'the team wins')
    eq(played.final.some((f) => f.isBot || f.username.startsWith('#bot')), false, 'he is not on the podium')
    eq([fin(played, a.username).won, fin(played, b.username).won], [true, true], 'both win')
    await leaveAll([a, b])
    done()
  }

  /* Nagła śmierć. */
  {
    const done = section('sudden_death: wrong floor and no guess knock out; spectators cannot guess')
    const [a, b, c] = [C(3), C(6), C(7)]
    const code = await createRoom(a, { gamemode: 'sudden_death', rounds: 0, timePerRound: 10, maxPlayers: 4 })
    await join(b, code); await join(c, code)
    readyAll([a, b, c])
    const played = await playMatch(code, a, () => [a, b, c], (round, u) => {
      if (u === a.username) return { dx: 0 }
      if (u === b.username) return round === 1 ? { dx: 130 } : null
      return round === 1 ? { dx: 0, wrongFloor: true } : { dx: 0 } // round 2: c is a spectator
    }, {
      afterResults: async (round) => {
        if (round !== 1) return
        const [state] = await b.ack<[SyncStatePayload | null]>('sync_state')
        eq(state?.results?.mode?.eliminated, [c.username], 'sync_state between rounds carries the mode')
      },
    })
    eq(played.rounds.map((r) => r.mode?.eliminated), [[c.username], [b.username]], 'c (wrong floor), then b (no guess)')
    eq([row(played.rounds[1], c.username).eliminated, row(played.rounds[1], c.username).score], [true, 0], 'the spectator\'s guess did not count')
    eq(played.summary?.winners, [a.username], 'a survives')
    await leaveAll([a, b, c])
    done()
  }

  for (const c of clients.values()) c.socket.disconnect()
  io?.close()
  server.close()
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
    console.log(n > 0 ? `headless: ${n} failures` : `headless: OK in ${Math.round((Date.now() - t0) / 1000)} s`)
    process.exit(n > 0 ? 1 : 0)
  })
