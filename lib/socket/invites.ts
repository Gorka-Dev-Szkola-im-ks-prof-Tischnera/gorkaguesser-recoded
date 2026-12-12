import { randomBytes } from 'crypto'
import { loadPlayerCards } from '@/lib/cosmetics'
import { createNotification } from '@/lib/notifications'
import type { PlayerCard } from '@/lib/playerCosmetics'
import { modeRules, seatLimit } from '@/lib/versusModes'
import { io, type VersusSocket } from './io'
import { occupiedSeatCount, rooms, serverState, DRAINING_MESSAGE } from './roomState'
import { hasLiveSocket } from './presenceStore'
import { onPresenceTick, userRoom } from './presence'
import { allow, allowSend, gateSend, refuse, wireId, wireUserId } from './social'
import { accountInRunningMatch } from './seatedRoom'
import {
  INVITE_TTL_MS,
  NOTIFICATION_PARTY_INVITE,
  type InviteCloseReason,
  type RespondResult,
  type SendResult,
} from './realtimeContract'
import type { RoomData } from './types'

/*
 * Party invites: "Zaproś znajomych" in a versus lobby.
 *
 *   invite:send {toUserId, roomCode}  from a socket seated in that lobby
 *   invite:incoming                    to every tab of the target
 *   invite:respond {id, accept}        the target; accept acks the room code
 *   invite:closed                      the target's tabs, with the reason
 *   invite:answered                    the inviter's tabs ("X dołącza", "X: nie teraz")
 *
 * An invite never seats anybody: "Dołącz" sends the target to
 * /versus?join=CODE, and join_room runs its own checks (lobby, free seat,
 * one seat per account). The sender must hold a seat in the room it names,
 * the room must be a custom lobby with a free seat, and the same rules as a
 * challenge apply (rate limit, ban, blocks, "Kto może mnie zapraszać").
 * Accepting is refused while the account plays a match (any tab): the join
 * would give up that seat.
 *
 * An accepted invite is not "joined" yet: it waits up to ACCEPT_WINDOW_MS
 * for the seat to show up in the room, and only then does the inviter hear
 * "X jest już w pokoju" (invite:answered accepted). If the join never lands
 * (the room filled, the tab went away) the invite just ends: the inviter is
 * never told somebody is coming who does not arrive.
 *
 * The invite ends when the room starts or closes (checked every presence
 * tick) or after INVITE_TTL_MS.
 */

interface Invite {
  id: string
  fromUserId: number
  toUserId: number
  roomCode: string
  from: PlayerCard
  to: PlayerCard
  expiresAt: number
  /** "Dołącz" pressed: waiting for the seat to land (epoch ms), else null. */
  acceptedAt: number | null
}

const invites = new Map<string, Invite>()
const ROOM_CODE_RE = /^[0-9A-Z]{4,8}$/
/** How long an accepted invite waits for its join_room before it lapses. */
const ACCEPT_WINDOW_MS = 60_000
/** One offline notification per (inviter, target, room). */
const notified = new Set<string>()

function dedupeKey(from: number, to: number, room: string): string {
  return `${from}>${to}@${room}`
}

function seatedUser(room: RoomData, userId: number): boolean {
  for (const p of room.players.values()) if (!p.bot && p.userId === userId) return true
  return false
}

function close(inv: Invite, reason: InviteCloseReason): void {
  invites.delete(inv.id)
  io?.to(userRoom(inv.toUserId)).emit('invite:closed', { id: inv.id, reason })
}

/** Ends invites whose room started, closed or filled, and the old ones. */
function sweep(now: number): void {
  for (const inv of invites.values()) {
    const room = rooms.get(inv.roomCode)
    if (inv.acceptedAt !== null) {
      // The target's tabs closed the pop-up at accept; only the inviter
      // is left to tell, and only once the seat is really there.
      if (room && room.status === 'lobby' && seatedUser(room, inv.toUserId)) {
        invites.delete(inv.id)
        io?.to(userRoom(inv.fromUserId)).emit('invite:answered', { id: inv.id, to: inv.to, accepted: true })
      } else if (!room || room.status !== 'lobby' || now - inv.acceptedAt > ACCEPT_WINDOW_MS) {
        invites.delete(inv.id)
      }
      continue
    }
    if (!room) close(inv, 'room_closed')
    else if (room.status !== 'lobby') close(inv, 'room_started')
    else if (seatedUser(room, inv.toUserId)) close(inv, 'joined')
    else if (now > inv.expiresAt) close(inv, 'expired')
  }
  if (notified.size > 5000) notified.clear()
}

onPresenceTick(sweep)

/** Re-send what is still pending to a tab that just connected. */
export function deliverPendingInvites(socket: VersusSocket): void {
  const userId = socket.data.userId
  if (!userId) return
  const now = Date.now()
  for (const inv of invites.values()) {
    if (inv.toUserId !== userId || inv.acceptedAt !== null) continue
    const room = rooms.get(inv.roomCode)
    if (!room || room.status !== 'lobby') continue
    const mode = modeRules(room.settings.gamemode)
    socket.emit('invite:incoming', {
      id: inv.id, from: inv.from, roomCode: inv.roomCode, mode: mode.key, modeLabel: mode.label, expiresAt: inv.expiresAt, serverNow: now,
    })
  }
}

export function registerInviteHandlers(socket: VersusSocket): void {
  socket.on('invite:send', async (data: unknown, cb: unknown) => {
    const ack = (typeof cb === 'function' ? cb : () => {}) as (r: SendResult) => void
    const fromId = socket.data.userId
    if (!fromId) return ack(refuse('auth', 'Zaloguj się, żeby zapraszać.'))
    const raw = data && typeof data === 'object' ? (data as { toUserId?: unknown; roomCode?: unknown }) : {}
    const toId = wireUserId(raw.toUserId)
    const code = typeof raw.roomCode === 'string' ? raw.roomCode.trim().toUpperCase() : ''
    if (!toId) return ack(refuse('bad_target', 'Nie ma takiego gracza.'))
    if (toId === fromId) return ack(refuse('self', 'Siebie nie trzeba zapraszać.'))
    if (!ROOM_CODE_RE.test(code)) return ack(refuse('room', 'Nie ma takiego pokoju.'))
    if (serverState.draining) return ack(refuse('draining', DRAINING_MESSAGE))
    if (!allowSend(fromId, 'invite')) return ack(refuse('rate_limited', 'Za dużo zaproszeń naraz. Odczekaj chwilę.'))

    // Only from a seat in that very room: nobody invites into a room they
    // are not in, and the code of a private room never leaks past its seats.
    const room = rooms.get(code)
    const roomCheck = (): ReturnType<typeof refuse> | null => {
      const r = rooms.get(code)
      if (!r || r !== room || socket.data.roomCode !== code || !r.players.has(socket.id)) {
        return refuse('room', 'Zaproszenia wysyłasz z lobby swojego pokoju.')
      }
      if (r.kind !== 'custom') return refuse('room', 'Do tego pokoju nie można zapraszać.')
      if (r.status !== 'lobby') return refuse('room', 'Mecz już trwa.')
      if (occupiedSeatCount(r) >= seatLimit(r.settings)) return refuse('room_full', 'Pokój jest pełny.')
      if (seatedUser(r, toId)) return refuse('already_in_room', 'Ten gracz już jest w pokoju.')
      return null
    }
    const early = roomCheck()
    if (early) return ack(early)
    const key = dedupeKey(fromId, toId, code)
    for (const inv of invites.values()) {
      if (dedupeKey(inv.fromUserId, inv.toUserId, inv.roomCode) === key) {
        return ack(refuse('pending', `${inv.to.displayName} ma już twoje zaproszenie do tego pokoju.`))
      }
    }

    try {
      const gate = await gateSend(fromId, toId, 'invite')
      if ('code' in gate) return ack(gate)
      const cards = await loadPlayerCards([fromId, toId])
      const from = cards.get(fromId)
      const to = cards.get(toId)
      if (!from || !to) return ack(refuse('bad_target', 'Nie ma takiego gracza.'))
      if (!socket.connected) return
      // The room can have started or filled during the awaits.
      const late = roomCheck()
      if (late) return ack(late)
      for (const inv of invites.values()) {
        if (dedupeKey(inv.fromUserId, inv.toUserId, inv.roomCode) === key) {
          return ack(refuse('pending', `${to.displayName} ma już twoje zaproszenie do tego pokoju.`))
        }
      }
      const mode = modeRules(room!.settings.gamemode)
      const live = hasLiveSocket(toId)

      if (!live) {
        // Offline: a notification with the join link (the room may be gone
        // by the time it is read; join_room then says so). A hidden player
        // is answered the same as an online one.
        if (!notified.has(key)) {
          notified.add(key)
          try {
            await createNotification(
              toId,
              NOTIFICATION_PARTY_INVITE,
              `${from.displayName} zaprasza cię do pokoju`,
              `Tryb: ${mode.label}. Dołącz, póki lobby czeka.`,
              `/versus?join=${code}`,
              fromId,
            )
          } catch (e) {
            console.error('[invite] notification failed', e)
          }
        }
        if (gate.to.showOnline) return ack({ ok: true, id: null, expiresAt: null, delivery: 'notified', to })
      }

      const id = randomBytes(12).toString('hex')
      const now = Date.now()
      const inv: Invite = { id, fromUserId: fromId, toUserId: toId, roomCode: code, from, to, expiresAt: now + INVITE_TTL_MS, acceptedAt: null }
      invites.set(id, inv)
      if (live) {
        io?.to(userRoom(toId)).emit('invite:incoming', {
          id, from, roomCode: code, mode: mode.key, modeLabel: mode.label, expiresAt: inv.expiresAt, serverNow: now,
        })
      }
      ack({ ok: true, id, expiresAt: inv.expiresAt, delivery: 'live', to })
    } catch (e) {
      console.error('[invite] send failed', e)
      ack(refuse('failed', 'Nie udało się wysłać zaproszenia. Spróbuj jeszcze raz.'))
    }
  })

  socket.on('invite:respond', (data: unknown, cb: unknown) => {
    const ack = (typeof cb === 'function' ? cb : () => {}) as (r: RespondResult) => void
    const userId = socket.data.userId
    if (!userId) return ack(refuse('auth', 'Zaloguj się, żeby grać.'))
    if (!allow(userId, 'invite:respond', 30, 60_000)) return ack(refuse('rate_limited', 'Za szybko. Odczekaj chwilę.'))
    const raw = data && typeof data === 'object' ? (data as { id?: unknown; accept?: unknown }) : {}
    const id = wireId(raw.id)
    const inv = id ? invites.get(id) : undefined
    if (!inv) return ack(refuse('expired', 'To zaproszenie już wygasło.'))
    if (inv.toUserId !== userId) return ack(refuse('not_yours', 'To zaproszenie nie jest do ciebie.'))

    const room = rooms.get(inv.roomCode)
    if (raw.accept !== true) {
      close(inv, 'declined')
      io?.to(userRoom(inv.fromUserId)).emit('invite:answered', { id: inv.id, to: inv.to, accepted: false })
      return ack({ ok: true })
    }
    if (!room) { close(inv, 'room_closed'); return ack(refuse('room', 'Ten pokój już nie istnieje.')) }
    if (room.status !== 'lobby') { close(inv, 'room_started'); return ack(refuse('room', 'Mecz w tym pokoju już trwa.')) }
    // Already there (another tab took the seat): nothing left to wait for.
    if (seatedUser(room, userId)) {
      if (inv.acceptedAt === null) close(inv, 'joined')
      return ack({ ok: true, roomCode: inv.roomCode })
    }
    // Joining from inside a match would give that seat up.
    if (accountInRunningMatch(userId)) return ack(refuse('in_match', 'Najpierw dokończ mecz.'))
    if (occupiedSeatCount(room) >= seatLimit(room.settings)) return ack(refuse('room_full', 'Pokój jest już pełny.'))
    // The join itself is join_room's, from /versus?join=CODE. The inviter
    // hears about it when the seat lands (sweep), not now.
    if (inv.acceptedAt === null) {
      inv.acceptedAt = Date.now()
      io?.to(userRoom(inv.toUserId)).emit('invite:closed', { id: inv.id, reason: 'joined' })
    }
    ack({ ok: true, roomCode: inv.roomCode })
  })
}

/** For the headless test: pending invites right now. */
export function pendingInviteCount(): number {
  return invites.size
}
