import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/adminAuth'
import { requireSameOrigin } from '@/lib/originCheck'
import { prisma } from '@/lib/prisma'
import { grantBadge } from '@/lib/badgesServer'

/*
 * "Potwierdź błąd: daj Łowcę bugów" on a contact thread (admins only).
 *
 *   GET   whether the button applies: the thread has an account behind it,
 *         and whether that player already holds the badge
 *   POST  grant "Łowca bugów" to the thread's author, once. The UserBadge
 *         unique key makes a second press (or a second thread by the same
 *         player) a no-op with no second notification. The notification
 *         names the admin as the actor and links the player's profile.
 */

const BADGE = 'bug_catcher' as const

async function load(rawId: string) {
  const id = Number(rawId)
  if (!Number.isInteger(id) || id <= 0) return null
  return prisma.contactThread.findUnique({
    where: { id },
    select: { id: true, subject: true, userId: true, user: { select: { username: true } } },
  })
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  const thread = await load((await params).id)
  if (!thread) return NextResponse.json({ error: 'Nie znaleziono wątku' }, { status: 404 })
  if (!thread.userId) return NextResponse.json({ applicable: false, granted: false })
  const has = await prisma.userBadge.findUnique({
    where: { userId_badgeId: { userId: thread.userId, badgeId: BADGE } },
    select: { createdAt: true },
  })
  return NextResponse.json({ applicable: true, granted: !!has, username: thread.user?.username ?? null })
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const bad = requireSameOrigin(req)
  if (bad) return bad
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  const thread = await load((await params).id)
  if (!thread) return NextResponse.json({ error: 'Nie znaleziono wątku' }, { status: 404 })
  if (!thread.userId) {
    return NextResponse.json({ error: 'To zgłoszenie wysłał gość, nie ma komu dać odznaki' }, { status: 409 })
  }
  const res = await grantBadge({
    userId: thread.userId,
    badgeId: BADGE,
    grantedById: parseInt(session.user.id),
    reason: `Potwierdzony błąd ze zgłoszenia #${thread.id}: ${thread.subject}`.slice(0, 300),
  })
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status })
  return NextResponse.json({ ok: true, granted: res.granted, already: !res.granted })
}
