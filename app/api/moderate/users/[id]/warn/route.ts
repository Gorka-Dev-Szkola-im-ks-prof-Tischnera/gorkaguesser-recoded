import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user.isAdmin && !session?.user.isModerator) {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  }

  const { id } = await params
  const { reason } = await req.json()
  if (!reason?.trim()) return NextResponse.json({ error: 'Podaj powód' }, { status: 400 })

  const userId = parseInt(id)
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
