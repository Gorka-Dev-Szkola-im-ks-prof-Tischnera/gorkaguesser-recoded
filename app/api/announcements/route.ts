import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { requireAdmin } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { createNotificationForAll } from '@/lib/notifications'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const announcements = await prisma.announcement.findMany({
    orderBy: { createdAt: 'desc' },
    include: { author: { select: { username: true } } },
  })

  return NextResponse.json(announcements)
}

export async function POST(req: Request) {
  // Roles re-read from the database: the JWT flags stay set for up to 30 days
  // after a demotion.
  const session = await requireAdmin()
  if (!session) {
    return NextResponse.json({ error: 'Tylko administrator może dodawać ogłoszenia' }, { status: 403 })
  }

  const { title, body } = await req.json()
  if (!title?.trim() || !body?.trim()) {
    return NextResponse.json({ error: 'Tytuł i treść są wymagane' }, { status: 400 })
  }

  const announcement = await prisma.announcement.create({
    data: { authorId: parseInt(session.user.id), title: title.trim(), body: body.trim() },
    include: { author: { select: { username: true } } },
  })

  await createNotificationForAll('announcement', `📣 ${title.trim()}`, body.trim())

  return NextResponse.json(announcement)
}
