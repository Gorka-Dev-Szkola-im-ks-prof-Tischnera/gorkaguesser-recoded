/**
 * Versus power-ups over real sockets, against an in-process server: who is
 * told what (grants, hints and the shield only to their owner, a bare marker
 * to everyone else), one use per round, +15 s holding the round open while a
 * late guess from anyone else is refused, Tarcza in Utrata HP, an account
 * that switched them off, the host's switch, and quick match starting with
 * them off.
 *
 * Same harness as lib/socket/modes/dev/headless.ts: a bare http server with
 * the versus Socket.IO server, session cookies signed with AUTH_SECRET for
 * local test users 3, 6 and 7, panoramas from the local table. Writes what a
 * real match writes (payouts to those users, Room rows), and switches user
 * 7's powerUpsEnabled off for one section; every account's switch is put
 * back as it was at the end.
 *
 * Held power-ups are put on a seat directly through the server's `rooms` map
 * (earning is random in what it hands out; earning itself is checked here
 * through the real grants and in powerUps.ts).
 *
 *   set -a; . ./.env.local; set +a; npx tsx lib/socket/dev/powerUpsHeadless.ts
 */
import { createServer } from 'http'
import type { AddressInfo } from 'net'
import { io as connectClient, type Socket } from 'socket.io-client'
import { encode } from 'next-auth/jwt'
import type { PlanSpot } from '@/lib/constants'
import { prisma } from '@/lib/prisma'
import { getSocketIO } from '@/lib/socket'
import {
  EXTRA_TIME_MS,
  type PowerUpAppliedPayload,
  type PowerUpGrantedPayload,
  type PowerUpKey,
  type PowerUpSelfState,
  type PowerUpUseResult,
  type RoomState,
  type RoundResultsPayload,
  type SyncStatePayload,
} from '@/lib/versusTypes'
import { POWER_UP_REFUSALS } from '@/lib/versusPowerUps'
import { panoramaSource } from '../panoramaPool'
import { rooms } from '../roomState'
import { check, eq, failureCount } from '../modes/dev/fixtures'
import type { PlayerState } from '../types'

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

  events<T = unknown>(name: string, since = 0): T[] {
    return this.log.slice(since).filter((e) => e.name === name).map((e) => e.args[0] as T)
  }

  ack<T extends unknown[]>(event: string, ...args: unknown[]): Promise<T> {
    return new Promise((resolve) => this.socket.emit(event, ...args, (...r: unknown[]) => resolve(r as T)))
  }

  async use(key: PowerUpKey): Promise<PowerUpUseResult> {
    const [res] = await this.ack<[PowerUpUseResult]>('powerup:use', { key })
    return res
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function section(name: string): () => void {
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

async function join(c: Client, code: string): Promise<void> {
  const [ok, err] = await c.ack<[boolean, string?]>('join_room', { roomCode: code })
  if (!ok) throw new Error(`${c.username} join_room: ${err}`)
}

async function leaveAll(clients: Client[]): Promise<void> {
  for (const c of clients) c.socket.emit('leave_room')
  await sleep(250)
}

function seatOf(code: string, c: Client): PlayerState {
  const room = rooms.get(code)
  const s = room && Array.from(room.players.values()).find((p) => p.username === c.username)
  if (!s) throw new Error(`no seat for ${c.username} in ${code}`)
  return s
}

function give(code: string, c: Client, held: PowerUpKey[]): void {
  const s = seatOf(code, c)
  if (!s.powerUps) throw new Error(`no power-up seat for ${c.username}`)
  s.powerUps.held = [...held]
}

async function answer(code: string) {
  const room = rooms.get(code)
  if (!room?.currentPanoramaId) throw new Error(`${code}: no live panorama`)
  const pano = await panoramaSource.load(room.currentPanoramaId)
  if (!pano) throw new Error('panorama vanished')
  return pano
}

function shoot(c: Client, pano: PlanSpot, dx: number): void {
  // To the side where the plan has room: cut off at its edge, a far miss would score after all.
  const guessedX = pano.x + dx > 2000 ? pano.x - dx : pano.x + dx
  c.socket.emit('submit_guess', { guessedX, guessedY: pano.y, guessedFloor: pano.floor, guessedBuilding: pano.building })
}

const SECRETS = ['"held"', 'shieldArmed', 'deadlineAt', 'powerUpsEnabled', '"hint"', 'usedKey', 'extraMs', 'clearViewRound', '"streak"', '"comeback"']

/** Nothing anybody else may not see in the room-wide events this client got. */
function noSecretsIn(c: Client, since: number, label: string): void {
  for (const e of c.log.slice(since)) {
    if (!['room_updated', 'round_results', 'game_finished', 'game_started'].includes(e.name)) continue
    const json = JSON.stringify(e.args)
    for (const s of SECRETS) check(!json.includes(s), `${label}: ${e.name} carries no ${s}`)
  }
}

async function main(): Promise<void> {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET is not set: source .env.local first')

  const pool = (await prisma.panorama.findMany({ where: { NOT: { x: 0, y: 0 } }, select: { id: true } })).map((p) => p.id)
  if (pool.length < 6) throw new Error('need at least 6 panoramas in the local table')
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

  const ids = [3, 6, 7]
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, username: true, powerUpsEnabled: true } })
  const byId = new Map(users.map((u) => [u.id, u]))
  // Put every account's own switch back as it was when the run ends.
  const original = new Map(users.map((u) => [u.id, u.powerUpsEnabled]))
  const clients = new Map<number, Client>()
  for (const id of ids) {
    const u = byId.get(id)
    if (!u) throw new Error(`user ${id} missing`)
    if (!u.powerUpsEnabled) await prisma.user.update({ where: { id }, data: { powerUpsEnabled: true } })
    const token = await encode({ token: { id: String(u.id), sub: String(u.id), name: u.username }, secret, salt: 'authjs.session-token' })
    const c = new Client(u.id, u.username, `authjs.session-token=${token}`)
    await c.connect(url)
    clients.set(id, c)
  }
  const C = (id: number) => clients.get(id)!

  try {
    /* ── Who is told what ─────────────────────────────────────────────── */
    {
      const done = section('standard: hints and grants to the owner, a bare marker to the rest')
      const [a, b, c] = [C(3), C(6), C(7)]
      const since = [a.mark(), b.mark(), c.mark()]
      const code = await createRoom(a, { gamemode: 'standard', rounds: 2, timePerRound: 60, maxPlayers: 4 })
      eq(rooms.get(code)?.settings.powerUps, true, '"Stwórz pokój" has them on by default')
      await join(b, code); await join(c, code)
      for (const x of [a, b, c]) x.socket.emit('set_ready', true)

      // Round 1.
      let m = a.mark()
      await a.waitFor('game_started', m)
      const st = await a.waitFor<[PowerUpSelfState]>('powerup:state', m, (s) => s.round === 1)
      eq([st.args[0].enabled, st.args[0].held, st.args[0].allowed], [true, [], ['extra_time', 'floor_hint', 'narrow']], 'round 1: an empty tray, the Klasyk three')
      const pano1 = await answer(code)
      give(code, a, ['floor_hint', 'narrow'])
      const mb = b.mark(); const mc = c.mark(); m = a.mark()
      const used = await a.use('floor_hint')
      check(used.ok, 'a uses Podpowiedź piętra')
      eq(used.state?.hint, { kind: 'floor', building: pano1.building, floor: pano1.floor }, 'the ack carries the true floor')
      const hintEv = await a.waitFor<[{ round: number; hint: { kind: string; floor?: number } }]>('powerup:hint', m)
      eq(hintEv.args[0].hint.floor, pano1.floor, 'powerup:hint to its owner')
      const own = await a.waitFor<[PowerUpAppliedPayload]>('powerup:applied', m)
      eq(own.args[0].key, 'floor_hint', 'the owner\'s copy names it')
      const seen = await b.waitFor<[PowerUpAppliedPayload]>('powerup:applied', mb)
      eq([seen.args[0].username, seen.args[0].phase, 'key' in seen.args[0]], [a.username, 'used', false], 'the others get the marker, no key')
      await c.waitFor('powerup:applied', mc)
      const again = await a.use('narrow')
      eq(again.ok ? 'ok' : again.error, POWER_UP_REFUSALS.usedThisRound, 'one per round, over the socket too')
      // a and b each score 500 (a grant), c nothing.
      shoot(a, pano1, 0); shoot(b, pano1, 0); shoot(c, pano1, 900)
      const r1 = await a.waitFor<[RoundResultsPayload]>('round_results', m)
      const rows = r1.args[0].results
      eq(rows.filter((r) => r.usedPowerUp).map((r) => r.username), [a.username], 'the results mark who used one')
      const ga = await a.waitFor<[PowerUpGrantedPayload]>('powerup:granted', m)
      eq([ga.args[0].reason, ga.args[0].round], ['great_round', 1], 'a earns one for 500 points')
      await b.waitFor('powerup:granted', mb)
      await sleep(300)
      eq(a.events('powerup:granted', m).length, 1, 'a hears only its own grant')
      eq(b.events('powerup:granted', mb).length, 1, 'b hears only its own grant')
      eq(c.events('powerup:granted', mc).length, 0, 'c, at 0 points, hears none')
      check(b.events('powerup:hint', since[1]).length === 0 && c.events('powerup:hint', since[2]).length === 0, 'nobody else ever gets a hint')
      const bState = b.events<PowerUpSelfState>('powerup:state', mb).at(-1)
      eq(bState?.held, seatOf(code, b).powerUps?.held, 'b\'s state is b\'s own tray')
      eq(seatOf(code, a).powerUps?.held.length, 2, 'a holds the leftover and the new one')

      // Round 2: the per-round fields are gone, the marker too.
      m = a.mark()
      await a.waitFor('game_started', m)
      const st2 = await a.waitFor<[PowerUpSelfState]>('powerup:state', m, (s) => s.round === 2)
      eq([st2.args[0].usedThisRound, st2.args[0].hint], [null, null], 'round 2 starts clean')
      const [sync0] = await b.ack<[SyncStatePayload | null]>('sync_state')
      eq(sync0?.room.players.find((p) => p.username === a.username)?.usedPowerUp ?? false, false, 'no marker on a new round')
      const pano2 = await answer(code)
      give(code, a, ['narrow'])
      const circle = await a.use('narrow')
      const h = circle.state?.hint
      check(circle.ok && h?.kind === 'circle' && Math.hypot(h.x - pano2.x, h.y - pano2.y) <= h.r, 'Zawężenie: the circle holds the answer')
      const [sync] = await b.ack<[SyncStatePayload | null]>('sync_state')
      eq(sync?.room.players.find((p) => p.username === a.username)?.usedPowerUp, true, 'a reloading player sees the marker in the room state')
      shoot(a, pano2, 0); shoot(b, pano2, 0); shoot(c, pano2, 0)
      await a.waitFor('game_finished', m, () => true, 30_000)
      eq(a.events('powerup:granted', m).length, 0, 'nothing is earned off the last round')
      noSecretsIn(b, since[1], 'b')
      noSecretsIn(c, since[2], 'c')
      await leaveAll([a, b, c])
      done()
    }

    /* ── +15 s ─────────────────────────────────────────────────────────── */
    {
      const done = section('+15 s: the round waits for its owner, a late guess from anyone else is refused')
      const [a, b] = [C(3), C(6)]
      const code = await createRoom(a, { gamemode: 'standard', rounds: 1, timePerRound: 10, maxPlayers: 2 })
      await join(b, code)
      a.socket.emit('set_ready', true); b.socket.emit('set_ready', true)
      const m = a.mark()
      await a.waitFor('game_started', m)
      await a.waitFor<[PowerUpSelfState]>('powerup:state', m, (s) => s.round === 1)
      const room = rooms.get(code)!
      const ends = room.roundEndsAt!
      give(code, a, ['extra_time'])
      const res = await a.use('extra_time')
      eq(res.state?.deadlineAt, ends + EXTRA_TIME_MS, 'own deadline, 15 s past the room clock')
      await sleep(ends - Date.now() + 1500)
      eq(room.status, 'playing', 'past the room clock, the round is still on')
      check(a.events('round_results', m).length === 0, 'no results yet')
      const pano = await answer(code)
      shoot(b, pano, 0)
      await sleep(400)
      eq([room.status, seatOf(code, b).guess], ['playing', undefined], 'b\'s late guess is refused')
      const t0 = Date.now()
      shoot(a, pano, 0)
      const r = await a.waitFor<[RoundResultsPayload]>('round_results', m, () => true, 5000)
      check(Date.now() - t0 < 2000, 'the owner\'s guess ends the round at once')
      const rows = r.args[0].results
      eq(rows.find((x) => x.username === a.username)?.score, 500, 'a scores inside its extension')
      eq([rows.find((x) => x.username === b.username)?.score, rows.find((x) => x.username === b.username)?.distance], [0, null], 'b has no guess')
      await a.waitFor('game_finished', m, () => true, 30_000)
      await leaveAll([a, b])
      done()
    }

    /* ── Tarcza ────────────────────────────────────────────────────────── */
    {
      const done = section('health_loss: Tarcza takes the hit, only its owner hears how much')
      const [a, b] = [C(3), C(6)]
      const code = await createRoom(a, { gamemode: 'health_loss', rounds: 1, startHp: 250, timePerRound: 60, maxPlayers: 2 })
      await join(b, code)
      a.socket.emit('set_ready', true); b.socket.emit('set_ready', true)
      const m = a.mark(); const mb = b.mark()
      await a.waitFor('game_started', m)
      await a.waitFor<[PowerUpSelfState]>('powerup:state', m, (s) => s.round === 1)
      eq(rooms.get(code)?.settings.powerUps, true, 'on')
      const pano = await answer(code)
      give(code, a, ['shield'])
      shoot(a, pano, 900)
      await sleep(250)
      const res = await a.use('shield')
      check(res.ok && res.state.shieldArmed, 'Tarcza goes up after the guess')
      shoot(b, pano, 0)
      const r = await a.waitFor<[RoundResultsPayload]>('round_results', m)
      const rowA = r.args[0].results.find((x) => x.username === a.username)!
      eq([rowA.hp, rowA.hpLost, rowA.eliminated, rowA.usedPowerUp], [250, undefined, false, true], 'a keeps 250 HP')
      const blocked = await a.waitFor<[PowerUpAppliedPayload]>('powerup:applied', m, (d) => d.phase === 'blocked')
      eq([blocked.args[0].key, blocked.args[0].blocked], ['shield', 250], 'the owner hears the block')
      await sleep(200)
      eq(b.events<PowerUpAppliedPayload>('powerup:applied', mb).filter((d) => d.phase === 'blocked').length, 0, 'the rival does not')
      await a.waitFor('game_finished', m, () => true, 30_000)
      await leaveAll([a, b])
      done()
    }

    /* ── Opted out, the host's switch, quick match ─────────────────────── */
    {
      const done = section('an account switched off; the host switch; quick match starts off')
      const [a, c] = [C(3), C(7)]
      await prisma.user.update({ where: { id: c.id }, data: { powerUpsEnabled: false } })
      const code = await createRoom(a, { gamemode: 'standard', rounds: 1, timePerRound: 60, maxPlayers: 2 })
      await join(c, code)
      // The host switches them off and on again in the lobby.
      let ml = a.mark()
      a.socket.emit('change_settings', { powerUps: false })
      await a.waitFor<[RoomState]>('room_updated', ml, (s) => s.settings.powerUps === false)
      ml = a.mark()
      a.socket.emit('change_settings', { powerUps: true })
      await a.waitFor<[RoomState]>('room_updated', ml, (s) => s.settings.powerUps === true)
      const m = a.mark(); const mc = c.mark()
      a.socket.emit('set_ready', true); c.socket.emit('set_ready', true)
      await a.waitFor('game_started', m)
      const sc = await c.waitFor<[PowerUpSelfState]>('powerup:state', mc, (s) => s.round === 1)
      eq([sc.args[0].enabled, sc.args[0].off, sc.args[0].allowed], [false, 'opted_out', []], 'c is told it opted out')
      give(code, c, ['floor_hint'])
      const res = await c.use('floor_hint')
      eq(res.ok ? 'ok' : res.error, POWER_UP_REFUSALS.optedOut, 'and cannot use one')
      const pano = await answer(code)
      shoot(a, pano, 0); shoot(c, pano, 0)
      await a.waitFor('game_finished', m, () => true, 40_000)
      eq(c.events('powerup:granted', mc).length, 0, 'c earns nothing at 500 points')
      await leaveAll([a, c])
      await prisma.user.update({ where: { id: c.id }, data: { powerUpsEnabled: true } })

      const off = await createRoom(a, { gamemode: 'standard', rounds: 1, powerUps: false })
      eq(rooms.get(off)?.settings.powerUps, false, 'create_room with powerUps: false')
      await leaveAll([a])

      const b = C(6)
      const ma = a.mark(); const mb = b.mark()
      a.socket.emit('quickMatch:join', {})
      await a.waitFor('quickMatch:queueCount', ma)
      b.socket.emit('quickMatch:join', {})
      const found = await a.waitFor<[{ roomCode: string }]>('quickMatch:found', ma)
      await b.waitFor('quickMatch:found', mb)
      const q = found.args[0].roomCode
      eq(rooms.get(q)?.settings.powerUps, false, 'quick match starts with power-ups off')
      await a.waitFor('game_started', ma)
      const qs = await a.waitFor<[PowerUpSelfState]>('powerup:state', ma, (s) => s.roomCode === q && s.round === 1)
      eq([qs.args[0].enabled, qs.args[0].off], [false, 'room'], 'and says so')
      const qr = await a.use('floor_hint')
      eq(qr.ok ? 'ok' : qr.error, POWER_UP_REFUSALS.off, 'a use is refused')
      await leaveAll([a, b])
      done()
    }
  } finally {
    for (const [id, enabled] of original) {
      await prisma.user.update({ where: { id }, data: { powerUpsEnabled: enabled } }).catch(() => {})
    }
    for (const c of clients.values()) c.socket.disconnect()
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
    console.log(n > 0 ? `powerUpsHeadless: ${n} failures` : `powerUpsHeadless: OK in ${Math.round((Date.now() - t0) / 1000)} s`)
    process.exit(n > 0 ? 1 : 0)
  })
