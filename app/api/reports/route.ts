import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { requireAdminOrMod } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  // Roles re-read from the database: the JWT flags stay set for up to 30 days
  // after a demotion.
  const session = await requireAdminOrMod()
  if (!session) {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  }

  const reports = await prisma.report.findMany({
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    include: {
      reporter: {
        select: {
          id: true,
          username: true,
          reportsMade: { select: { status: true } },
        },
      },
      reported: {
        select: { id: true, username: true, warnCount: true, isBanned: true, mutedUntil: true },
      },
      reviewedBy: { select: { username: true } },
    },
  })

  const now = Date.now()
  const data = reports.map((r) => ({
    ...r,
    // Only a chat mute still running (the panel shows "Czat: blokada").
    reported: { ...r.reported, mutedUntil: r.reported.mutedUntil && r.reported.mutedUntil.getTime() > now ? r.reported.mutedUntil : null },
    reporter: {
      id: r.reporter.id,
      username: r.reporter.username,
      goodReports: r.reporter.reportsMade.filter((x) => x.status === 'valid').length,
      badReports: r.reporter.reportsMade.filter((x) => x.status === 'false').length,
    },
  }))

  return NextResponse.json(data)
}

export async function POST(req: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { reportedId, reason, details } = await req.json()

  const VALID_REASONS = ['spam', 'offensive_username', 'cheating', 'harassment', 'other']
  if (!reportedId || !VALID_REASONS.includes(reason)) {
    return NextResponse.json({ error: 'Nieprawidłowe dane' }, { status: 400 })
  }

  if (details !== undefined && details !== null) {
    if (typeof details !== 'string' || details.length > 1000) {
      return NextResponse.json({ error: 'Szczegóły mogą mieć maksymalnie 1000 znaków' }, { status: 400 })
    }
  }

  const reporterId = parseInt(session.user.id)
  if (reporterId === reportedId) {
    return NextResponse.json({ error: 'Nie możesz zgłosić siebie' }, { status: 400 })
  }

  const reportedUser = await prisma.user.findUnique({ where: { id: reportedId }, select: { id: true } })
  if (!reportedUser) {
    return NextResponse.json({ error: 'Użytkownik nie istnieje' }, { status: 404 })
  }

  const existing = await prisma.report.findFirst({
    where: { reporterId, reportedId, status: 'pending' },
  })
  if (existing) {
    return NextResponse.json({ error: 'Masz już oczekujące zgłoszenie na tego użytkownika' }, { status: 409 })
  }

  const report = await prisma.report.create({
    data: { reporterId, reportedId, reason, details: details ?? null },
  })

  return NextResponse.json({ id: report.id })
}
