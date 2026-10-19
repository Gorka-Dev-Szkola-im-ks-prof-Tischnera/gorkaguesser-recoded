import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminOrMod } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { linkedGroup } from '@/lib/altLinks'
import { currentClanSeason } from '@/lib/clans'

/**
 * Ban for botting, and every account a moderator has confirmed as the same
 * person. This is what the clan pledge promises: get caught scripting and the
 * alts go with the main.
 *
 * Only CONFIRMED AltLinks widen the ban. Suspicion from shared networks never
 * does, because half the school shares one. Staff accounts in the group are
 * never banned here, so a bad link cannot lock the moderators out.
 *
 * GET previews exactly who the POST would ban, so the button can say it first.
 */

async function resolveGroup(userId: number) {
  const ids = await linkedGroup(userId)
  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, username: true, isBanned: true, isAdmin: true, isModerator: true },
  })
  const primary = users.find((u) => u.id === userId) ?? null
  const linked = users.filter((u) => u.id !== userId)
  return { primary, linked }
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdminOrMod())) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  const userId = parseInt((await params).id)
  if (!Number.isInteger(userId)) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

  const { primary, linked } = await resolveGroup(userId)
  if (!primary) return NextResponse.json({ error: 'Nie znaleziono' }, { status: 404 })
  return NextResponse.json({
    primary: { id: primary.id, username: primary.username, isBanned: primary.isBanned },
    linked: linked.map((u) => ({ id: u.id, username: u.username, isBanned: u.isBanned, staff: u.isAdmin || u.isModerator })),
  })
}

const schema = z.object({ reason: z.string().trim().min(3).max(300) })

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminOrMod()
  if (!session) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  const userId = parseInt((await params).id)
  if (!Number.isInteger(userId)) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Podaj powód (3-300 znaków)' }, { status: 400 })
  const reason = parsed.data.reason

  const { primary, linked } = await resolveGroup(userId)
  if (!primary) return NextResponse.json({ error: 'Nie znaleziono' }, { status: 404 })
  if (primary.isAdmin || primary.isModerator) {
    return NextResponse.json({ error: 'Nie można zbanować konta z obsługi' }, { status: 409 })
  }

  const linkedTargets = linked.filter((u) => !u.isAdmin && !u.isModerator)
  const allIds = [primary.id, ...linkedTargets.map((u) => u.id)]
  const reviewerId = parseInt(session.user.id)
  const now = new Date()
  const season = await currentClanSeason()

  await prisma.$transaction([
    prisma.user.update({
      where: { id: primary.id },
      data: { isBanned: true, banReason: `Botowanie: ${reason}` },
    }),
    ...(linkedTargets.length > 0
      ? [
          prisma.user.updateMany({
            where: { id: { in: linkedTargets.map((u) => u.id) } },
            data: { isBanned: true, banReason: `Botowanie (konto powiązane z @${primary.username}): ${reason}` },
          }),
        ]
      : []),
    // Points a script gave a class this season are taken back. Rewards other
    // members already claimed stay theirs; the total simply drops.
    prisma.clanContribution.deleteMany({ where: { userId: { in: allIds }, season } }),
    prisma.clanMembership.deleteMany({ where: { userId: { in: allIds } } }),
    prisma.botFlag.updateMany({
      where: { userId: { in: allIds }, status: 'open' },
      data: { status: 'banned', reviewedById: reviewerId, reviewedAt: now, note: reason },
    }),
    prisma.notification.createMany({
      data: allIds.map((id) => ({
        userId: id,
        type: 'ban',
        title: 'Twoje konto zostało zablokowane',
        body: id === primary.id
          ? `Powód: botowanie. ${reason}`
          : `Powód: botowanie na powiązanym koncie @${primary.username}. ${reason}`,
      })),
    }),
  ])

  return NextResponse.json({
    banned: [primary.username, ...linkedTargets.map((u) => u.username)],
    skippedStaff: linked.filter((u) => u.isAdmin || u.isModerator).map((u) => u.username),
  })
}
