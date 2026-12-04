import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminOrMod, canModerateTarget } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'

const bodySchema = z.object({ reason: z.string().min(1, 'Podaj powód').max(500) })

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await requireAdminOrMod()
  if (!staff) {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  }

  const { id } = await params
  const body = bodySchema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.issues[0].message }, { status: 400 })
  const { reason } = body.data

  const userId = parseInt(id)
  if (isNaN(userId)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })
  // Staff protection: no action against admins, and moderators only by an admin.
  if (!(await canModerateTarget(staff, userId))) {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { warnCount: true, isBanned: true, username: true } })
  if (!user) return NextResponse.json({ error: 'Nie znaleziono użytkownika' }, { status: 404 })
  if (user.isBanned) return NextResponse.json({ error: 'Użytkownik jest już zbanowany' }, { status: 409 })

  const newWarnCount = user.warnCount + 1
  const autoBan = newWarnCount >= 3

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      warnCount: newWarnCount,
      ...(autoBan ? { isBanned: true, banReason: 'Automatyczny ban po 3 ostrzeżeniach' } : {}),
    },
  })

  await createNotification(
    userId,
    'warn',
    `Otrzymałeś ostrzeżenie (${newWarnCount}/3)`,
    `Powód: ${reason}${autoBan ? ' — Po 3 ostrzeżeniach Twoje konto zostało automatycznie zablokowane.' : ''}`,
  )

  if (autoBan) {
    await createNotification(
      userId,
      'ban',
      'Twoje konto zostało zablokowane',
      'Otrzymałeś 3 ostrzeżenia. Twoje konto zostało automatycznie zablokowane.',
    )
  }

  return NextResponse.json({ warnCount: updated.warnCount, isBanned: updated.isBanned })
}
