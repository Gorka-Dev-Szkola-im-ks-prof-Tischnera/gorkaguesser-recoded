/**
 * What the quick match scripts in this folder share: the versus server on a
 * free port of this machine, and players who connect to it over real sockets
 * and are signed in the way Auth.js does it.
 * Dev only: nothing in the app imports this file.
 */
import { createServer } from 'http'
import type { AddressInfo } from 'net'
import { io as openSocket, type Socket } from 'socket.io-client'
import { encode } from 'next-auth/jwt'
import { prisma } from '@/lib/prisma'
import { getSocketIO } from '@/lib/socket'
import { QUICK_RATING_START } from '@/lib/versusRating'
import type { QuickMatchMode } from '@/lib/versusTypes'
import { check, failureCount } from '../modes/dev/fixtures'
import { quickMatchQueue, rooms, type QuickMatchEntry } from '../roomState'
import type { RoomData } from '../types'

/** The one place every panorama shows, for a fixture in `panoramaSource`. */
export const PANO = { x: 1000, y: 1000, floor: 3, validFloors: '[]' }

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function until(what: string, ok: () => boolean, timeoutMs = 60_000): Promise<void> {
  const deadline = performance.now() + timeoutMs
  while (!ok()) {
    if (performance.now() > deadline) throw new Error(`timed out: ${what}`)
    await sleep(10)
  }
}

export interface TestAccount { id: number; username: string }

/** The accounts `prefix-1`, `prefix-2`, ...: made if missing, ratings back to the start. */
export async function testAccounts(prefix: string, n: number): Promise<TestAccount[]> {
  const start = { quickRating: QUICK_RATING_START, quickRatedMatches: 0, botElo: 1000, botMatchesPlayed: 0 }
  const accounts: TestAccount[] = []
  for (let i = 1; i <= n; i++) {
    const username = `${prefix}-${i}`
    accounts.push(await prisma.user.upsert({
      where: { username },
      create: { username, email: `${username}@example.com`, passwordHash: 'x' },
      update: start,
      select: { id: true, username: true },
    }))
  }
  return accounts
}

/** One browser tab of one player. */
export class TestClient {
  /** Everything the server has sent to it. */
  readonly log: { name: string; args: unknown[] }[] = []
  socket!: Socket
  constructor(readonly account: TestAccount, private readonly open: () => Socket) {}

  /** Connects, or connects anew after `socket.disconnect()`. */
  async connect(): Promise<this> {
    this.socket = this.open()
    this.socket.onAny((name: string, ...args: unknown[]) => { this.log.push({ name, args }) })
    await new Promise<void>((resolve, reject) => {
      this.socket.once('connect', () => resolve())
      this.socket.once('connect_error', reject)
    })
    return this
  }

  count(name: string): number { return this.log.filter((e) => e.name === name).length }
  last<T>(name: string): T | undefined { return this.log.filter((e) => e.name === name).at(-1)?.args[0] as T | undefined }
  sees(name: string, times = 1, timeoutMs?: number): Promise<void> {
    return until(`${this.account.username} sees ${name}`, () => this.count(name) >= times, timeoutMs)
  }
  ack<T extends unknown[]>(event: string, ...args: unknown[]): Promise<T> {
    return new Promise((resolve) => this.socket.emit(event, ...args, (...r: unknown[]) => resolve(r as T)))
  }
  /** A round trip: everything sent before it has reached the server's handlers. */
  async heard(): Promise<void> { await this.ack('sync_state') }

  /** Asks to queue, and waits until the server has heard it. */
  async join(mode: QuickMatchMode = 'standard'): Promise<void> {
    this.socket.emit('quickMatch:join', { mode })
    await this.heard()
  }
  async cancel(): Promise<void> {
    this.socket.emit('quickMatch:cancel')
    await this.heard()
  }
  async leave(): Promise<void> {
    this.socket.emit('leave_room')
    await this.heard()
  }
  /** Guesses `dx` pixels away from the spot; 0 is a full score. */
  shoot(dx: number): void {
    this.socket.emit('submit_guess', { guessedX: PANO.x + dx, guessedY: PANO.y, guessedFloor: PANO.floor })
  }

  /** What the server holds about this player: the place in the queue, the room the queue made. */
  get entry(): QuickMatchEntry | undefined { return quickMatchQueue.get(this.socket.id ?? '') }
  get room(): RoomData | undefined { return rooms.get(this.last<{ roomCode: string }>('quickMatch:found')?.roomCode ?? '') }
}

export interface TestServer {
  clients: TestClient[]
  signIn: (account: TestAccount) => Promise<TestClient>
  close: () => void
}

export async function startTestServer(): Promise<TestServer> {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET is not set')
  const server = createServer((_req, res) => { res.statusCode = 404; res.end() })
  const io = getSocketIO(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const clients: TestClient[] = []
  return {
    clients,
    signIn: async (account) => {
      const token = await encode({ token: { id: String(account.id), sub: String(account.id) }, secret, salt: 'authjs.session-token' })
      const client = new TestClient(account, () => openSocket(url, {
        path: '/api/socket',
        transports: ['websocket'],
        extraHeaders: { cookie: `authjs.session-token=${token}` },
        reconnection: false,
        forceNew: true,
      }))
      clients.push(client)
      return client.connect()
    },
    close: () => {
      for (const c of clients) c.socket.disconnect()
      io?.close()
      server.close()
    },
  }
}

/** Checks that no field these players were ever sent is named after a rating. */
export function checkNothingAboutRatings(clients: TestClient[]): void {
  for (const c of clients) {
    const told = new Set<string>()
    // By the names of the fields: a socket id can spell "elo" by chance.
    JSON.stringify(c.log, (key, value) => {
      if (/rating|rated|elo(?!ad)|matchRef|queuedAt|pairing/i.test(key)) told.add(key)
      return value
    })
    check(told.size === 0, `${c.account.username} hears nothing about a rating (${[...told].join(', ')})`)
  }
}

/** Runs a script to the end: prints what came of it, exits with 1 if anything failed. */
export function runScript(name: string, main: () => Promise<void>): void {
  const from = performance.now()
  main()
    .catch((e) => {
      console.error(e)
      check(false, `${name} threw`)
    })
    .finally(async () => {
      await prisma.$disconnect().catch(() => {})
      const n = failureCount()
      console.log(n > 0 ? `${name}: ${n} failures` : `${name}: OK in ${Math.round((performance.now() - from) / 1000)} s`)
      process.exit(n > 0 ? 1 : 0)
    })
}
