import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'
import { checkRateLimit, createRateLimitStore } from '@/lib/rateLimit'
import { requireSameOrigin } from '@/lib/originCheck'
import { blockUser, pairWhere, relationFromRows, unblockUser } from '@/lib/friends'
import { applyRealtimeRelation, invalidateRealtimeSocial } from '@/lib/socket/presenceStore'

/*
 * /api/friends/[userId]: send, answer, cancel and remove friend requests, and
 * block or unblock a player.
 *
 * `Friendship` keeps one non-block row per pair, and its unique key is
 * directional (requesterId, addresseeId), so every lookup here checks both
 * directions (lib/friends.ts explains the shape, blocks included).
 *
 *   POST  send a request to [userId]. If [userId] already sent one to the
 *         caller, it is accepted instead: two people asking each other is a
 *         yes from both. A block either way refuses it.
 *   PUT   { action }:
 *           accept   their request to me
 *           reject   their request to me (the row goes, they are not told)
 *           cancel   my request to them
 *           remove   unfriend
 *           block    hides both ways, drops the friendship and any request
 *           unblock  lifts my block only
 *
 * Every write tells the realtime server (invalidateRealtimeSocial) so online
 * lists, challenges and invites follow at once. Every POST to a new id writes
 * a notification for that person, so requests are rate-limited per sender.
 */

const userIdParam = z.string().regex(/^\d{1,9}$/).transform(Number)
const putSchema = z.object({ action: z.enum(['accept', 'reject', 'cancel', 'remove', 'block', 'unblock']) })

// Generous for a real player adding a class's worth of people, tight enough
// that a script cannot spray notifications across the user table.
const requestLimiter = createRateLimitStore()
const REQUEST_LIMIT = 20
const REQUEST_WINDOW_MS = 10 * 60 * 1000

// Answers, removals and blocks write no notification but still hit the
// database: a looser bucket of their own.
const actionLimiter = createRateLimitStore()
const ACTION_LIMIT = 60
const ACTION_WINDOW_MS = 10 * 60 * 1000

const nameOf = (u: { username: string; displayName: string } | null) => u?.displayName || u?.username || 'Ktoś'
const profileLink = (username: string) => `/profile/${encodeURIComponent(username)}`

async function readTarget(params: Promise<{ userId: string }>) {
  const parsed = userIdParam.safeParse((await params).userId)
  return parsed.success ? parsed.data : null
}

export async function POST(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const bad = requireSameOrigin(req)
  if (bad) return bad
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const requesterId = parseInt(session.user.id)
    const addresseeId = await readTarget(params)
    if (addresseeId === null) return NextResponse.json({ error: 'Nieprawidłowy gracz' }, { status: 400 })

    if (requesterId === addresseeId) {
      return NextResponse.json({ error: 'Nie możesz dodać siebie' }, { status: 400 })
    }

    if (!checkRateLimit(requestLimiter, String(requesterId), REQUEST_LIMIT, REQUEST_WINDOW_MS)) {
      return NextResponse.json({ error: 'Zwolnij trochę, spróbuj za kilka minut' }, { status: 429 })
    }

    const [requester, addressee, rows] = await Promise.all([
      prisma.user.findUnique({ where: { id: requesterId }, select: { username: true, displayName: true, isBanned: true } }),
      prisma.user.findUnique({ where: { id: addresseeId }, select: { id: true, isBanned: true } }),
      prisma.friendship.findMany({ where: pairWhere(requesterId, addresseeId) }),
    ])

    if (!requester || requester.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })
    if (!addressee || addressee.isBanned) return NextResponse.json({ error: 'Nie znaleziono gracza' }, { status: 404 })

    const relation = relationFromRows(requesterId, addresseeId, rows)
    if (relation === 'blocked') {
      return NextResponse.json({ error: 'Ten gracz jest zablokowany. Odblokuj go, żeby wysłać zaproszenie.' }, { status: 409 })
    }
    if (relation === 'blocked_by') {
      // Says nothing about who blocked whom.
      return NextResponse.json({ error: 'Nie możesz zaprosić tego gracza' }, { status: 403 })
    }
    if (relation === 'friends') return NextResponse.json({ error: 'Już jesteście znajomymi' }, { status: 409 })
    if (relation === 'pending_sent') return NextResponse.json({ error: 'Zaproszenie już wysłane' }, { status: 409 })

    if (relation === 'pending_received') {
      // They asked first: this is an answer, not a second request.
      const pending = rows.find((r) => r.status === 'pending')!
      const res = await prisma.friendship.updateMany({ where: { id: pending.id, status: 'pending' }, data: { status: 'accepted' } })
      applyRealtimeRelation(requesterId, addresseeId, 'friends')
      if (res.count === 1) {
        await createNotification(
          addresseeId,
          'friend_accepted',
          'Zaproszenie zaakceptowane',
          `${nameOf(requester)} jest teraz Twoim znajomym!`,
          profileLink(requester.username),
          requesterId,
        ).catch(() => null)
      }
      return NextResponse.json({ ok: true, accepted: true })
    }

    try {
      await prisma.friendship.create({ data: { requesterId, addresseeId } })
    } catch (err) {
      // Two parallel requests from the same sender: the unique key let one in.
      if ((err as { code?: string } | null)?.code === 'P2002') {
        return NextResponse.json({ error: 'Zaproszenie już wysłane' }, { status: 409 })
      }
      throw err
    }
    invalidateRealtimeSocial([requesterId, addresseeId])

    // Decoration on a completed write: a failed notification must not turn a
    // sent request into a 500.
    await createNotification(
      addresseeId,
      'friend_request',
      'Nowe zaproszenie',
      `${nameOf(requester)} wysłał(a) Ci zaproszenie do znajomych`,
      profileLink(requester.username),
      requesterId,
    ).catch(() => null)

    return NextResponse.json({ ok: true, accepted: false })
  } catch (err) {
    console.error('[friends POST]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const bad = requireSameOrigin(req)
  if (bad) return bad
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const me = parseInt(session.user.id)
    const otherId = await readTarget(params)
    if (otherId === null || otherId === me) return NextResponse.json({ error: 'Nieprawidłowy gracz' }, { status: 400 })

    const body = putSchema.safeParse(await req.json().catch(() => null))
    if (!body.success) return NextResponse.json({ error: 'Nieznana akcja' }, { status: 400 })
    const { action } = body.data

    if (!checkRateLimit(actionLimiter, String(me), ACTION_LIMIT, ACTION_WINDOW_MS)) {
      return NextResponse.json({ error: 'Zwolnij trochę, spróbuj za kilka minut' }, { status: 429 })
    }

    if (action === 'block') {
      const target = await prisma.user.findUnique({ where: { id: otherId }, select: { id: true } })
      if (!target) return NextResponse.json({ error: 'Nie znaleziono gracza' }, { status: 404 })
      await blockUser(me, otherId)
      return NextResponse.json({ ok: true, relation: 'blocked' })
    }
    if (action === 'unblock') {
      await unblockUser(me, otherId)
      return NextResponse.json({ ok: true, relation: 'none' })
    }

    const rows = await prisma.friendship.findMany({ where: pairWhere(me, otherId) })
    const relation = relationFromRows(me, otherId, rows)
    const pending = rows.find((r) => r.status === 'pending')
    const accepted = rows.find((r) => r.status === 'accepted')

    if (action === 'accept') {
      if (relation === 'friends') return NextResponse.json({ ok: true, relation: 'friends' })
      if (relation !== 'pending_received' || !pending) {
        return NextResponse.json({ error: 'Nie znaleziono zaproszenia' }, { status: 404 })
      }
      const res = await prisma.friendship.updateMany({ where: { id: pending.id, status: 'pending' }, data: { status: 'accepted' } })
      applyRealtimeRelation(me, otherId, 'friends')
      if (res.count === 1) {
        const accepter = await prisma.user.findUnique({ where: { id: me }, select: { username: true, displayName: true } })
        await createNotification(
          pending.requesterId,
          'friend_accepted',
          'Zaproszenie zaakceptowane',
          `${nameOf(accepter)} jest teraz Twoim znajomym!`,
          profileLink(accepter?.username ?? ''),
          me,
        ).catch(() => null)
      }
      return NextResponse.json({ ok: true, relation: 'friends' })
    }

    // reject (theirs), cancel (mine) and remove (accepted) all delete one row,
    // and only the row the action names: a reject never drops a friendship.
    const row =
      action === 'reject' ? (relation === 'pending_received' ? pending : undefined)
      : action === 'cancel' ? (relation === 'pending_sent' ? pending : undefined)
      : relation === 'friends' ? accepted : undefined
    if (!row) {
      // Already gone (a double tap, the other side answered first): done.
      return NextResponse.json({ ok: true, relation: relation === 'blocked_by' ? 'none' : relation })
    }
    await prisma.friendship.deleteMany({ where: { id: row.id, status: row.status } })
    if (row.status === 'accepted') applyRealtimeRelation(me, otherId, 'unfriended')
    else invalidateRealtimeSocial([me, otherId])
    return NextResponse.json({ ok: true, relation: 'none' })
  } catch (err) {
    console.error('[friends PUT]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
