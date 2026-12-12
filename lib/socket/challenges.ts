import { randomBytes } from 'crypto'
import { loadPlayerCards } from '@/lib/cosmetics'
import { createNotification } from '@/lib/notifications'
import type { PlayerCard } from '@/lib/playerCosmetics'
import { io, type VersusSocket } from './io'
import { serverState, DRAINING_MESSAGE } from './roomState'
import { hasLiveSocket } from './presenceStore'
import { isLiveSocket, isSoloSocket, liveSocketsOf, userRoom } from './presence'
import { allow, allowSend, gateSend, loadParties, pairKey, refuse, relationFromDb, wireId, wireUserId } from './social'
import { accountInRunningMatch, defaultRoomSettings, inRunningMatch, openSeatedRoom } from './seatedRoom'
import {
  CHALLENGE_TTL_MS,
  NOTIFICATION_DUEL_CHALLENGE,
  type ChallengeClosed,
  type RespondResult,
  type SendResult,
} from './realtimeContract'

/*
 * Duel challenges: "Wyzwij" on a player, a 30 s pop-up on their side,
 * "Przyjmij" opens a private Pojedynek with both already seated.
 *
 *   challenge:send {toUserId}       sender (any tab); acked with the outcome
 *   challenge:incoming              to every tab of the target
 *   challenge:outgoing              to every tab of the sender ("Czekam na odpowiedź")
 *   challenge:respond {id, accept}  the target, from one tab
 *   challenge:cancel {id}           the sender
 *   challenge:closed                both sides, with the reason
 *   challenge:start {roomCode}      to the two sockets the server seated
 *
 * Every rule is checked here, never trusted from the client: rate limits
 * (SEND_LIMITS), a banned or missing account, blocks either way, the target's
 * "Kto może mnie zapraszać", one pending challenge per pair, and the sender
 * not being in a running match. The server picks who gets seated: the socket
 * that accepted and a live socket of the sender. A client never names one.
 *
 * Offline targets get a Notification ("X wyzwał cię na pojedynek", linking
 * to the sender's profile) instead of a pop-up, and so does a target who lets
 * the 30 s run out. A target who hides their presence is treated as online
 * from the sender's side (they wait the 30 s like for anyone), so the answer
 * never tells whether a hidden player is there.
 */

interface Challenge {
  id: string
  fromUserId: number
  toUserId: number
  /** The tab that sent it: seated first if it is still connected. */
  fromSocketId: string
  from: PlayerCard
  to: PlayerCard
  expiresAt: number
  timer: ReturnType<typeof setTimeout>
  /** A Notification was already written (offline target). */
  notified: boolean
  /** Accept in progress: no second accept, no timeout under it. */
  accepting: boolean
}

const challenges = new Map<string, Challenge>()
const byPair = new Map<string, string>()
/** Sends in flight per pair, so two parallel sends cannot both pass the "one pending" check. */
const inflight = new Set<string>()
/** The last offline notification per pair: an offline target gets one per 10 min. */
const notifiedAt = new Map<string, number>()
const NOTIFY_EVERY_MS = 10 * 60_000

function emitClosed(userId: number, data: ChallengeClosed): void {
  io?.to(userRoom(userId)).emit('challenge:closed', data)
}

function drop(c: Challenge): void {
  clearTimeout(c.timer)
  challenges.delete(c.id)
  if (byPair.get(pairKey(c.fromUserId, c.toUserId)) === c.id) byPair.delete(pairKey(c.fromUserId, c.toUserId))
}

async function notifyOffline(fromId: number, fromUsername: string, fromName: string, toId: number): Promise<void> {
  const key = `${fromId}>${toId}`
  const now = Date.now()
  const last = notifiedAt.get(key)
  if (last !== undefined && now - last < NOTIFY_EVERY_MS) return
  notifiedAt.set(key, now)
  if (notifiedAt.size > 5000) {
    for (const [k, at] of notifiedAt) if (now - at > NOTIFY_EVERY_MS) notifiedAt.delete(k)
  }
  try {
    await createNotification(
      toId,
      NOTIFICATION_DUEL_CHALLENGE,
      `${fromName} wyzwał cię na pojedynek`,
      'Wyzwanie minęło. Zajrzyj na profil i odbij piłeczkę, kiedy będziecie online.',
      `/profile/${encodeURIComponent(fromUsername)}`,
      fromId,
    )
  } catch (e) {
    console.error('[challenge] notification failed', e)
  }
}

function expire(id: string): void {
  const c = challenges.get(id)
  if (!c || c.accepting) return
  drop(c)
  emitClosed(c.fromUserId, { id, reason: 'timeout', message: `${c.to.displayName} nie odpowiada. Wyzwanie wygasło.` })
  emitClosed(c.toUserId, { id, reason: 'timeout', message: 'Wyzwanie wygasło.' })
  if (!c.notified) void notifyOffline(c.fromUserId, c.from.username, c.from.displayName, c.toUserId)
}

/**
 * A live socket of the sender that may be seated: a tab with the app shell
 * mounted (a tab detached on /lern-map or a site page is not), not in a
 * match, and preferably not in a solo round (that tab holds the start until
 * the round ends, components/realtime/RealtimeProvider.tsx). The sending tab
 * wins a tie.
 */
function senderSocket(c: Challenge): VersusSocket | null {
  const first = io?.sockets.sockets.get(c.fromSocketId)
  const candidates = [
    ...(first && first.data.userId === c.fromUserId ? [first] : []),
    ...liveSocketsOf(c.fromUserId).filter((s) => s !== first),
  ].filter((s) => isLiveSocket(s) && !inRunningMatch(s))
  return candidates.find((s) => !isSoloSocket(s)) ?? candidates[0] ?? null
}

/**
 * Every challenge this account sent, withdrawn: its last live tab left the
 * app shell (realtime.ts, on `realtime:detach`), so nobody is left to seat.
 */
export function withdrawChallengesFrom(userId: number): void {
  for (const c of [...challenges.values()]) {
    if (c.fromUserId !== userId || c.accepting) continue
    drop(c)
    emitClosed(c.toUserId, { id: c.id, reason: 'cancelled', message: `${c.from.displayName} wycofuje wyzwanie.` })
    emitClosed(c.fromUserId, { id: c.id, reason: 'cancelled' })
  }
}

/** Re-send what is still pending to a tab that just connected. */
export function deliverPendingChallenges(socket: VersusSocket): void {
  const userId = socket.data.userId
  if (!userId) return
  const now = Date.now()
  for (const c of challenges.values()) {
    if (c.accepting) continue
    if (c.toUserId === userId) socket.emit('challenge:incoming', { id: c.id, from: c.from, expiresAt: c.expiresAt, serverNow: now })
    else if (c.fromUserId === userId) socket.emit('challenge:outgoing', { id: c.id, to: c.to, expiresAt: c.expiresAt, serverNow: now })
  }
}

export function registerChallengeHandlers(socket: VersusSocket): void {
  socket.on('challenge:send', async (data: unknown, cb: unknown) => {
    const ack = (typeof cb === 'function' ? cb : () => {}) as (r: SendResult) => void
    const fromId = socket.data.userId
    if (!fromId) return ack(refuse('auth', 'Zaloguj się, żeby wyzywać.'))
    const toId = wireUserId(data && typeof data === 'object' ? (data as { toUserId?: unknown }).toUserId : undefined)
    if (!toId) return ack(refuse('bad_target', 'Nie ma takiego gracza.'))
    if (toId === fromId) return ack(refuse('self', 'Nie możesz wyzwać samego siebie.'))
    if (serverState.draining) return ack(refuse('draining', DRAINING_MESSAGE))
    if (!allowSend(fromId, 'challenge')) return ack(refuse('rate_limited', 'Za dużo wyzwań naraz. Odczekaj chwilę.'))
    // Any tab of the account: a match in tab A stops a duel from tab B.
    if (inRunningMatch(socket) || accountInRunningMatch(fromId)) return ack(refuse('in_match', 'Najpierw dokończ mecz.'))

    const pk = pairKey(fromId, toId)
    if (byPair.has(pk) || inflight.has(pk)) {
      const c = challenges.get(byPair.get(pk) ?? '')
      return ack(refuse('pending', c && c.fromUserId === toId
        ? `${c.from.displayName} już cię wyzwał. Odpowiedz na jego wyzwanie.`
        : 'Już czekasz na odpowiedź od tego gracza.'))
    }
    inflight.add(pk)
    try {
      const gate = await gateSend(fromId, toId, 'challenge')
      if ('code' in gate) return ack(gate)
      const cards = await loadPlayerCards([fromId, toId])
      const from = cards.get(fromId)
      const to = cards.get(toId)
      if (!from || !to) return ack(refuse('bad_target', 'Nie ma takiego gracza.'))
      // The awaits took a moment.
      if (!socket.connected) return
      if (byPair.has(pk)) return ack(refuse('pending', 'Już czekasz na odpowiedź od tego gracza.'))
      if (inRunningMatch(socket) || accountInRunningMatch(fromId)) return ack(refuse('in_match', 'Najpierw dokończ mecz.'))

      const live = hasLiveSocket(toId)
      if (!live && gate.to.showOnline) {
        // Visibly offline: nothing to wait for. One notification, and done.
        await notifyOffline(fromId, from.username, from.displayName, toId)
        return ack({ ok: true, id: null, expiresAt: null, delivery: 'notified', to })
      }

      const id = randomBytes(12).toString('hex')
      const now = Date.now()
      const expiresAt = now + CHALLENGE_TTL_MS
      const c: Challenge = {
        id,
        fromUserId: fromId,
        toUserId: toId,
        fromSocketId: socket.id,
        from,
        to,
        expiresAt,
        timer: setTimeout(() => expire(id), CHALLENGE_TTL_MS),
        notified: false,
        accepting: false,
      }
      c.timer.unref?.()
      challenges.set(id, c)
      byPair.set(pk, id)

      if (live) {
        io?.to(userRoom(toId)).emit('challenge:incoming', { id, from, expiresAt, serverNow: now })
      } else {
        // Hidden and offline: the sender waits like for anyone, and the
        // notification goes now rather than after the 30 s.
        c.notified = true
        void notifyOffline(fromId, from.username, from.displayName, toId)
      }
      io?.to(userRoom(fromId)).emit('challenge:outgoing', { id, to, expiresAt, serverNow: now })
      ack({ ok: true, id, expiresAt, delivery: 'live', to })
    } catch (e) {
      console.error('[challenge] send failed', e)
      ack(refuse('failed', 'Nie udało się wysłać wyzwania. Spróbuj jeszcze raz.'))
    } finally {
      inflight.delete(pk)
    }
  })

  socket.on('challenge:respond', async (data: unknown, cb: unknown) => {
    const ack = (typeof cb === 'function' ? cb : () => {}) as (r: RespondResult) => void
    const userId = socket.data.userId
    if (!userId) return ack(refuse('auth', 'Zaloguj się, żeby grać.'))
    if (!allow(userId, 'challenge:respond', 30, 60_000)) return ack(refuse('rate_limited', 'Za szybko. Odczekaj chwilę.'))
    const raw = data && typeof data === 'object' ? (data as { id?: unknown; accept?: unknown }) : {}
    const id = wireId(raw.id)
    const c = id ? challenges.get(id) : undefined
    if (!c) return ack(refuse('expired', 'To wyzwanie już wygasło.'))
    if (c.toUserId !== userId) return ack(refuse('not_yours', 'To wyzwanie nie jest do ciebie.'))
    if (c.accepting) return ack(refuse('busy', 'Już zaczynamy ten pojedynek.'))

    if (raw.accept !== true) {
      drop(c)
      emitClosed(c.fromUserId, { id: c.id, reason: 'declined', message: `${c.to.displayName} odrzuca wyzwanie.` })
      emitClosed(c.toUserId, { id: c.id, reason: 'declined' })
      return ack({ ok: true })
    }

    if (serverState.draining) return ack(refuse('draining', DRAINING_MESSAGE))
    if (inRunningMatch(socket) || accountInRunningMatch(userId)) {
      return ack(refuse('in_match', 'Najpierw dokończ mecz, potem przyjmij wyzwanie.'))
    }
    if (accountInRunningMatch(c.fromUserId)) {
      drop(c)
      const busy = `${c.from.displayName} właśnie gra mecz. Wyzwanie przepada.`
      emitClosed(c.toUserId, { id: c.id, reason: 'failed', message: busy })
      emitClosed(c.fromUserId, { id: c.id, reason: 'failed', message: 'Grasz mecz, więc wyzwanie przepadło.' })
      return ack(refuse('unavailable', busy))
    }
    const host = senderSocket(c)
    if (!host) {
      drop(c)
      const gone = `${c.from.displayName} nie jest już dostępny.`
      emitClosed(c.toUserId, { id: c.id, reason: 'failed', message: gone })
      emitClosed(c.fromUserId, { id: c.id, reason: 'failed', message: 'Nie udało się zacząć pojedynku.' })
      return ack(refuse('unavailable', gone))
    }
    c.accepting = true
    clearTimeout(c.timer)
    // Neither account may have been banned, nor either side blocked the
    // other, in the 30 s since the send.
    let parties: Awaited<ReturnType<typeof loadParties>>
    let blocked: boolean
    try {
      const [p, rel] = await Promise.all([loadParties(c.fromUserId, c.toUserId), relationFromDb(c.fromUserId, c.toUserId)])
      parties = p
      blocked = rel.blocked
    } catch {
      c.accepting = false
      c.timer = setTimeout(() => expire(c.id), Math.max(1000, c.expiresAt - Date.now()))
      return ack(refuse('failed', 'Nie udało się zacząć pojedynku. Spróbuj jeszcze raz.'))
    }
    if (blocked || !parties.from || parties.from.isBanned || !parties.to || parties.to.isBanned) {
      drop(c)
      emitClosed(c.fromUserId, { id: c.id, reason: 'failed', message: 'Pojedynek nie może się zacząć.' })
      emitClosed(c.toUserId, { id: c.id, reason: 'failed', message: 'Pojedynek nie może się zacząć.' })
      return ack(refuse('unavailable', 'Pojedynek nie może się zacząć.'))
    }
    const result = await openSeatedRoom({
      host,
      guest: socket,
      settings: defaultRoomSettings('duel'),
      name: `Pojedynek ${c.from.displayName} vs ${c.to.displayName}`,
    })
    drop(c)
    if (!result.ok) {
      emitClosed(c.fromUserId, { id: c.id, reason: 'failed', message: result.error })
      emitClosed(c.toUserId, { id: c.id, reason: 'failed', message: result.error })
      return ack(refuse('failed', result.error))
    }
    emitClosed(c.fromUserId, { id: c.id, reason: 'accepted', roomCode: result.code, message: `${c.to.displayName} przyjmuje wyzwanie!` })
    emitClosed(c.toUserId, { id: c.id, reason: 'accepted', roomCode: result.code })
    // Only the two seated tabs move; the others just close the pop-up.
    host.emit('challenge:start', { id: c.id, roomCode: result.code })
    socket.emit('challenge:start', { id: c.id, roomCode: result.code })
    ack({ ok: true, roomCode: result.code })
  })

  socket.on('challenge:cancel', (data: unknown, cb: unknown) => {
    const ack = (typeof cb === 'function' ? cb : () => {}) as (r: RespondResult) => void
    const userId = socket.data.userId
    if (!userId) return ack(refuse('auth', 'Zaloguj się, żeby grać.'))
    if (!allow(userId, 'challenge:cancel', 30, 60_000)) return ack(refuse('rate_limited', 'Za szybko. Odczekaj chwilę.'))
    const id = wireId(data && typeof data === 'object' ? (data as { id?: unknown }).id : undefined)
    const c = id ? challenges.get(id) : undefined
    if (!c) return ack({ ok: true })
    if (c.fromUserId !== userId) return ack(refuse('not_yours', 'To nie twoje wyzwanie.'))
    if (c.accepting) return ack(refuse('busy', 'Za późno, pojedynek już się zaczyna.'))
    drop(c)
    emitClosed(c.toUserId, { id: c.id, reason: 'cancelled', message: `${c.from.displayName} wycofuje wyzwanie.` })
    emitClosed(c.fromUserId, { id: c.id, reason: 'cancelled' })
    ack({ ok: true })
  })
}

/** For the headless test: pending challenges right now. */
export function pendingChallengeCount(): number {
  return challenges.size
}
