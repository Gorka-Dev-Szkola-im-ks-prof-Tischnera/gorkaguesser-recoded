import { NextResponse } from 'next/server'
import { requireAdminOrMod } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  // Roles re-read from the database: the JWT flags stay set for up to 30 days
  // after a demotion.
  const session = await requireAdminOrMod()
  if (!session) {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  }

  const { id } = await params
  const { action } = await req.json()

  if (action !== 'valid' && action !== 'false') {
    return NextResponse.json({ error: 'Nieprawidłowa akcja' }, { status: 400 })
  }

  const report = await prisma.report.findUnique({ where: { id: parseInt(id) } })
  if (!report) return NextResponse.json({ error: 'Nie znaleziono' }, { status: 404 })
  if (report.status !== 'pending') {
    return NextResponse.json({ error: 'Zgłoszenie już rozpatrzone' }, { status: 409 })
  }

  const updated = await prisma.report.update({
    where: { id: parseInt(id) },
    data: {
      status: action,
      reviewedById: parseInt(session.user.id),
      reviewedAt: new Date(),
    },
  })

  if (action === 'valid') {
    await createNotification(
      report.reporterId,
      'report_accepted',
      'Dziękujemy za zgłoszenie!',
      'Twoje zgłoszenie zostało rozpatrzone pozytywnie. Pomogłeś utrzymać porządek w społeczności.',
    )
  } else {
    await createNotification(
      report.reporterId,
      'report_rejected',
      'Zgłoszenie odrzucone',
      'Twoje zgłoszenie zostało uznane za fałszywe. Prosimy zgłaszać tylko rzeczywiste naruszenia.',
    )
  }

  return NextResponse.json(updated)
}
