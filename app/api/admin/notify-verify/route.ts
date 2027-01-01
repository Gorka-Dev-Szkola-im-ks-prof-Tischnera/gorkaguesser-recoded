import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sendVerifyReminderEmail } from '@/lib/email'
import { requireAdmin } from '@/lib/adminAuth'

export async function POST() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // Only accounts with an address. "Put your address right or lose the account" is no message for a player who has none.
  const rows = await prisma.user.findMany({
    where: { email: { not: null } },
    select: { id: true, email: true },
  })
  const users = rows.flatMap(({ id, email }) => (email ? [{ id, email }] : []))

  // Create in-app notifications for all of them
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
