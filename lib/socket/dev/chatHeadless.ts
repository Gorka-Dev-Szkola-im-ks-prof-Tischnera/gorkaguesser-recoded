/**
 * Versus chat over real sockets against an in-process server: history on
 * join / rejoin / sync_state / chat_sync, quick lines, sticker ownership,
 * reactions (toggle, per-user cap, hidden from a seat blocked with the
 * reactor), report (row, dedupe, self), rate limit,
 * the 30-line cap, host mute dropping lines from history, no private fields.
 *
 * Writes (dev DB): one UserInventory row (user 3, sticker gg), Report rows,
 * Room rows, one 'blocked' Friendship row (3 and 7) for a section. All removed at the end. Needs local users 3, 6 and 7 and the
 * sticker shop items (npm run db:seed:shop).
 *
 *   set -a; . ./.env.local; set +a; npx tsx lib/socket/dev/chatHeadless.ts
 */
import { createServer } from 'http'
import type { AddressInfo } from 'net'
import { io as connectClient, type Socket } from 'socket.io-client'
import { encode } from 'next-auth/jwt'
import { prisma } from '@/lib/prisma'
import { getSocketIO } from '@/lib/socket'
import { panoramaSource } from '../panoramaPool'
import { applyRealtimeRelation, invalidateRealtimeSocial, presenceStore } from '../presenceStore'
import { check, eq, failureCount } from '../modes/dev/fixtures'
import type { ChatMessage, ChatReactions, ChatReportResult } from '@/lib/versusTypes'

type Ev = { name: string; args: unknown[] }
class Client {
  readonly log: Ev[] = []
  private wake: Array<() => void> = []
  socket!: Socket
  constructor(readonly id: number, readonly username: string, readonly cookie: string) {}
  async connect(url: string) {
    this.socket = connectClient(url, { path: '/api/socket', transports: ['websocket'], extraHeaders: { cookie: this.cookie }, reconnection: false, forceNew: true })
    this.socket.onAny((name: string, ...args: unknown[]) => { this.log.push({ name, args }); for (const w of this.wake.splice(0)) w() })
    await new Promise<void>((resolve, reject) => { this.socket.once('connect', () => resolve()); this.socket.once('connect_error', reject) })
  }
  mark() { return this.log.length }
  async waitFor<T extends unknown[]>(name: string, since: number, pred: (...a: T) => boolean = () => true, timeoutMs = 5000): Promise<T> {
    const deadline = Date.now() + timeoutMs
    for (;;) {
      for (let i = since; i < this.log.length; i++) { const e = this.log[i]; if (e.name === name && pred(...(e.args as T))) return e.args as T }
      const left = deadline - Date.now()
      if (left <= 0) throw new Error(`${this.username}: no ${name} within ${timeoutMs} ms`)
      await new Promise<void>((r) => { const t = setTimeout(r, left); this.wake.push(() => { clearTimeout(t); r() }) })
    }
  }
  events<T>(name: string, since = 0): T[] { return this.log.slice(since).filter((e) => e.name === name).map((e) => e.args[0] as T) }
  ack<T extends unknown[]>(event: string, ...args: unknown[]): Promise<T> { return new Promise((r) => this.socket.emit(event, ...args, (...x: unknown[]) => r(x as T))) }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function main() {
  const secret = process.env.AUTH_SECRET!
  const startedAt = new Date()
  const pool = (await prisma.panorama.findMany({ where: { NOT: { x: 0, y: 0 } }, select: { id: true } })).map((p) => p.id)
  panoramaSource.pick = async (n, exclude) => pool.filter((id) => !exclude.includes(id)).slice(0, n)
  const server = createServer((_q, s) => { s.statusCode = 404; s.end() })
  const io = getSocketIO(server)
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const users = await prisma.user.findMany({ where: { id: { in: [3, 6, 7] } }, select: { id: true, username: true } })
  const byId = new Map(users.map((u) => [u.id, u]))
  const connect = async (id: number) => {
    const u = byId.get(id)!
    const token = await encode({ token: { id: String(u.id), sub: String(u.id), name: u.username }, secret, salt: 'authjs.session-token' })
    const c = new Client(u.id, u.username, `authjs.session-token=${token}`)
    await c.connect(url)
    return c
  }
  const ggItem = await prisma.shopItem.findFirst({ where: { category: 'sticker', stickerId: 'gg' }, select: { id: true } })
  let invId: number | null = null
  let blockId: number | null = null

  try {
    const a = await connect(3)
    let b = await connect(6)
    const c = await connect(7)

    console.log('- join gets an empty history')
    const [code] = await a.ack<[string | null]>('create_room', { name: 'chat test', maxPlayers: 4, isPrivate: true, gamemode: 'standard', rounds: 3, timePerRound: 60 })
    check(code, 'room created')
    let m = b.mark()
    const [okB] = await b.ack<[boolean]>('join_room', { roomCode: code })
    check(okB, 'b joined')
    const [h0] = await b.waitFor<[{ roomCode: string; messages: ChatMessage[] }]>('chat_history', m)
    eq(h0.roomCode, code, 'history room code')
    eq(h0.messages.length, 0, 'empty history')
    const seatB = (await b.waitFor<[{ roomCode: string; seatToken: string }]>('seat_token', m))[0]

    console.log('- text, quick, bogus quick, unowned sticker')
    m = b.mark()
    a.socket.emit('send_chat', 'hej <3')
    const [l1] = await b.waitFor<[ChatMessage]>('chat_message', m)
    eq(l1.text, 'hej <3', 'text line')
    check(typeof l1.id === 'string' && l1.id.length > 0, 'line has id')
    m = b.mark()
    a.socket.emit('send_chat', { quick: 'gg' })
    const [l2] = await b.waitFor<[ChatMessage]>('chat_message', m)
    eq([l2.text, l2.quick], ['GG', 'gg'], 'quick line')
    m = b.mark()
    a.socket.emit('send_chat', { quick: 'nope' })
    a.socket.emit('send_chat', { sticker: 'gg' })
    await sleep(600)
    eq(b.events('chat_message', m).length, 0, 'bogus quick and unowned sticker dropped')

    console.log('- owned sticker (after the miss recheck)')
    invId = (await prisma.userInventory.create({ data: { userId: 3, itemId: ggItem!.id } })).id
    await sleep(5300)
    m = b.mark()
    a.socket.emit('send_chat', { sticker: 'gg' })
    const [l3] = await b.waitFor<[ChatMessage]>('chat_message', m)
    eq([l3.sticker, l3.text], ['gg', 'GG'], 'sticker line')
    m = b.mark()
    a.socket.emit('send_chat', { sticker: 'not-a-sticker' })
    await sleep(400)
    eq(b.events('chat_message', m).length, 0, 'unknown sticker dropped')

    console.log('- rate limit')
    await sleep(3100)
    m = a.mark()
    for (let i = 0; i < 4; i++) a.socket.emit('send_chat', `spam ${i}`)
    await a.waitFor('chat_rejected', m, (d: { reason: string }) => d.reason === 'rate_limited')
    await sleep(300)
    eq(a.events('chat_message', m).length, 3, '3 of 4 delivered')

    console.log('- reactions')
    m = a.mark()
    b.socket.emit('chat_react', { id: l1.id, reaction: 'fire' })
    let [r] = await a.waitFor<[{ id: string; reactions: ChatReactions }]>('chat_reactions', m)
    eq(r, { id: l1.id!, reactions: { fire: [b.username] } }, 'fire added')
    m = a.mark()
    b.socket.emit('chat_react', { id: l1.id, reaction: 'laugh' })
    ;[r] = await a.waitFor('chat_reactions', m)
    eq(Object.keys(r.reactions).sort(), ['fire', 'laugh'], 'two reactions')
    m = a.mark()
    b.socket.emit('chat_react', { id: l1.id, reaction: 'skull' })
    b.socket.emit('chat_react', { id: l1.id, reaction: 'bogus' })
    b.socket.emit('chat_react', { id: 'nope', reaction: 'fire' })
    await sleep(400)
    eq(a.events('chat_reactions', m).length, 0, 'third reaction, bad key and bad id refused')
    m = a.mark()
    b.socket.emit('chat_react', { id: l1.id, reaction: 'fire' })
    ;[r] = await a.waitFor('chat_reactions', m)
    eq(r.reactions, { laugh: [b.username] }, 'fire toggled off')

    console.log('- report')
    const [rep] = await b.ack<[ChatReportResult]>('chat_report', { id: l1.id })
    eq(rep, { ok: true }, 'report ok')
    const row = await prisma.report.findFirst({ where: { reporterId: 6, reportedId: 3, reason: 'chat', createdAt: { gte: startedAt } } })
    check(row && row.details?.includes(code!) && row.details.includes('hej <3'), `report row with room and text: ${row?.details}`)
    const [rep2] = await b.ack<[ChatReportResult]>('chat_report', { id: l2.id })
    eq(rep2, { ok: true, already: true }, 'second report deduped')
    const [rep3] = await a.ack<[ChatReportResult]>('chat_report', { id: l1.id })
    eq(rep3.ok, false, 'own line not reportable')

    console.log('- history on join, sync, rejoin; no private fields')
    m = c.mark()
    const [okC] = await c.ack<[boolean]>('join_room', { roomCode: code })
    check(okC, 'c joined')
    const [h1] = await c.waitFor<[{ roomCode: string; messages: ChatMessage[] }]>('chat_history', m)
    eq(h1.messages.length, 6, 'history has the 6 lines')
    eq(h1.messages[0].reactions, { laugh: [b.username] }, 'history carries reactions')
    const json = JSON.stringify(h1)
    check(!json.includes('senderUserId') && !json.includes('userId') && !json.includes('seatToken'), 'no private fields in history')
    const [synced] = await c.ack<[ChatMessage[] | null]>('chat_sync')
    eq(synced?.length, 6, 'chat_sync returns history')
    m = c.mark()
    await c.ack('sync_state')
    await c.waitFor('chat_history', m)
    check(true, 'sync_state pushes history')

    b.socket.disconnect()
    await sleep(300)
    b = await connect(6)
    m = b.mark()
    const [okRe] = await b.ack<[boolean]>('rejoin_room', seatB)
    check(okRe, 'b rejoined')
    const [h2] = await b.waitFor<[{ messages: ChatMessage[] }]>('chat_history', m)
    eq(h2.messages.length, 6, 'rejoin gets history')

    console.log('- reactions: hidden from a seat blocked with the reactor')
    await sleep(3100)
    m = a.mark()
    b.socket.emit('send_chat', 'linia b')
    const [lb] = await a.waitFor<[ChatMessage]>('chat_message', m)
    blockId = (await prisma.friendship.create({ data: { requesterId: 3, addresseeId: 7, status: 'blocked' } })).id
    applyRealtimeRelation(3, 7, 'blocked')
    const ma = a.mark()
    const mb = b.mark()
    c.socket.emit('chat_react', { id: lb.id, reaction: 'fire' })
    const [rb] = await b.waitFor<[{ id: string; reactions: ChatReactions }]>('chat_reactions', mb)
    eq(rb.reactions, { fire: [c.username] }, 'a seat with no block sees who reacted')
    await sleep(400)
    const toA = a.events<{ id: string; reactions: ChatReactions }>('chat_reactions', ma)
    check(toA.every((x) => !JSON.stringify(x.reactions).includes(c.username)), `the blocked seat never gets the reactor (${JSON.stringify(toA)})`)
    const [histA] = await a.ack<[ChatMessage[]]>('chat_sync')
    const lineA = histA.find((x) => x.id === lb.id)
    check(lineA && !JSON.stringify(lineA.reactions ?? {}).includes(c.username), 'nor in its history')
    await prisma.friendship.delete({ where: { id: blockId } })
    blockId = null
    for (const [x, y] of [[3, 7], [7, 3]]) presenceStore().users.get(x)?.blocked.delete(y)
    invalidateRealtimeSocial([3, 7])

    console.log('- cap at 30 and host mute')
    await sleep(3100)
    for (let round = 0; round < 4; round++) {
      for (const cl of [a, b, c]) for (let i = 0; i < 3; i++) cl.socket.emit('send_chat', `${cl.username} ${round}.${i}`)
      await sleep(3100)
    }
    const [capped] = await c.ack<[ChatMessage[]]>('chat_sync')
    eq(capped.length, 30, 'history capped at 30')
    eq(capped[capped.length - 1].text.endsWith('3.2'), true, 'newest kept')
    a.socket.emit('mute_player', c.username)
    await sleep(300)
    const [afterMute] = await b.ack<[ChatMessage[]]>('chat_sync')
    check(afterMute.every((x) => x.username !== c.username), 'muted player dropped from history')
    m = b.mark()
    c.socket.emit('send_chat', 'muted line')
    await sleep(400)
    eq(b.events('chat_message', m).length, 0, 'muted player cannot chat')

    for (const cl of [a, b, c]) { cl.socket.emit('leave_room'); }
    await sleep(300)
    for (const cl of [a, b, c]) cl.socket.disconnect()
  } finally {
    if (invId) await prisma.userInventory.delete({ where: { id: invId } }).catch(() => {})
    if (blockId) await prisma.friendship.delete({ where: { id: blockId } }).catch(() => {})
    await prisma.report.deleteMany({ where: { reason: 'chat', createdAt: { gte: startedAt } } })
    await prisma.room.deleteMany({ where: { createdAt: { gte: startedAt } } }).catch(() => {})
    io?.close()
    server.close()
    await prisma.$disconnect()
  }
  console.log(failureCount() === 0 ? 'ALL OK' : `${failureCount()} FAILURES`)
  process.exit(failureCount() === 0 ? 0 : 1)
}
main().catch((e) => { console.error(e); process.exit(1) })
