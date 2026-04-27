import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { sendVerifyReminderEmail } from '@/lib/email'

export async function POST() {
  const session = await auth()
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
  }

  const users = await prisma.user.findMany({
    select: { id: true, email: true },
  })

  // Create in-app notifications for all users
  await prisma.notification.createMany({
    data: users.map((u) => ({
      userId: u.id,
      type: 'system',
      title: 'Zweryfikuj swój adres e-mail',
      body: 'Prosimy o aktualizację adresu e-mail w ustawieniach konta przed kolejną aktualizacją. Konta z nieprawidłowymi adresami mogą zostać usunięte.',
      link: '/profile',
    })),
    skipDuplicates: false,
  })

  // Fire-and-forget email blast — don't await all, collect failures
  let emailsSent = 0
  for (const u of users) {
    try {
      await sendVerifyReminderEmail(u.email)
      emailsSent++
    } catch {
      // continue — one bad address shouldn't stop the blast
    }
  }

  return NextResponse.json({ ok: true, notified: users.length, emailsSent })
}
