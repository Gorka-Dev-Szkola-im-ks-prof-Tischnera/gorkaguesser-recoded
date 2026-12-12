import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/adminAuth'
import { requireSameOrigin } from '@/lib/originCheck'
import { prisma } from '@/lib/prisma'
import { GRANTABLE_BADGE_IDS } from '@/lib/badges'
import { grantBadge, loadBadgeViews, revokeBadge } from '@/lib/badgesServer'

/*
 * /api/admin/badges: hand-granted badges (lib/badges.ts GRANTABLE_BADGE_IDS).
 *
 *   GET    ?userId=N   that player's badges (derived and granted, with the
 *                      grant notes) for the admin's "Odznaki" dialog
 *   POST   { userId, badgeId, reason }   grant; idempotent, notifies once
 *   DELETE { userId, badgeId, reason? }  revoke a granted badge
 *
 * Admin only, re-read from the database (lib/adminAuth.ts). Writes need a
 * same-origin request. A derived badge cannot be granted or revoked here: the
 * player's data earns it.
 */

const userIdSchema = z.coerce.number().int().positive().max(2_147_483_647)
const badgeSchema = z.enum(GRANTABLE_BADGE_IDS)

const grantSchema = z.object({
  userId: userIdSchema,
  badgeId: badgeSchema,
  reason: z.string().trim().min(3, 'Podaj powód (min. 3 znaki)').max(300),
})

const revokeSchema = z.object({
  userId: userIdSchema,
  badgeId: badgeSchema,
})

export async function GET(req: Request) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  const parsed = userIdSchema.safeParse(new URL(req.url).searchParams.get('userId'))
  if (!parsed.success) return NextResponse.json({ error: 'Nieprawidłowy gracz' }, { status: 400 })

  const user = await prisma.user.findUnique({
    where: { id: parsed.data },
    select: { id: true, username: true, displayName: true },
  })
  if (!user) return NextResponse.json({ error: 'Nie znaleziono gracza' }, { status: 404 })

  const badges = await loadBadgeViews(user.id, true)
  return NextResponse.json({ user, badges, grantable: GRANTABLE_BADGE_IDS })
}

export async function POST(req: Request) {
  const bad = requireSameOrigin(req)
  if (bad) return bad
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })

  const body = grantSchema.safeParse(await req.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: body.error.issues[0]?.message ?? 'Nieprawidłowe dane' }, { status: 400 })

  const res = await grantBadge({
    userId: body.data.userId,
    badgeId: body.data.badgeId,
    grantedById: parseInt(session.user.id),
    reason: body.data.reason,
  })
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status })
  return NextResponse.json({ ok: true, granted: res.granted, badges: await loadBadgeViews(body.data.userId, true) })
}

export async function DELETE(req: Request) {
  const bad = requireSameOrigin(req)
  if (bad) return bad
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })

  const body = revokeSchema.safeParse(await req.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'Nieprawidłowe dane' }, { status: 400 })

  const removed = await revokeBadge(body.data.userId, body.data.badgeId)
  return NextResponse.json({ ok: true, removed, badges: await loadBadgeViews(body.data.userId, true) })
}
