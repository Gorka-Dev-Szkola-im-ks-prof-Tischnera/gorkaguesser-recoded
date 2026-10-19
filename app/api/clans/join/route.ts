import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { CLAN_SWITCH_GRACE_MS as GRACE_MS, switchOpensAt } from '@/lib/clans'
import { recordAccountSignals } from '@/lib/accountSignals'

const schema = z.object({
  clanId: z.number().int().positive(),
  /**
   * The no-bots pledge from the join screen. Must be literally `true`: the
   * server will not record a membership the player did not agree to.
   */
  pledge: z.literal(true),
})

/** Join a class, or switch to another one once the cooldown has passed. */
export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Musisz zaakceptować zakaz botowania, żeby dołączyć.' }, { status: 400 })
  }

  const [user, clan, current] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } }),
    prisma.clan.findUnique({ where: { id: parsed.data.clanId }, select: { id: true, name: true, isActive: true } }),
    prisma.clanMembership.findUnique({ where: { userId }, select: { clanId: true, joinedAt: true } }),
  ])
  if (!user || user.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })
  if (!clan || !clan.isActive) return NextResponse.json({ error: 'Nie ma takiej klasy' }, { status: 404 })
  if (current?.clanId === clan.id) return NextResponse.json({ error: 'Już jesteś w tej klasie' }, { status: 409 })

  const now = new Date()
  if (current) {
    const inGrace = now.getTime() - current.joinedAt.getTime() < GRACE_MS
    const opensAt = switchOpensAt(current.joinedAt)
    if (!inGrace && now < opensAt) {
      return NextResponse.json(
        { error: `Klasę możesz zmienić dopiero ${opensAt.toLocaleDateString('pl-PL')}.`, switchOpensAt: opensAt.toISOString() },
        { status: 409 },
      )
    }
  }

  await prisma.clanMembership.upsert({
    where: { userId },
    create: { userId, clanId: clan.id, joinedAt: now, pledgedAt: now },
    // A free switch inside the grace window keeps the original join time, so
    // it cannot be used to restart the cooldown forever.
    update: {
      clanId: clan.id,
      pledgedAt: now,
      ...(current && now.getTime() - current.joinedAt.getTime() < GRACE_MS ? {} : { joinedAt: now }),
    },
  })
  await recordAccountSignals(userId, request.headers, now)

  return NextResponse.json({ ok: true, clan: clan.name })
}
