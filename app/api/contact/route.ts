import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// POST /api/contact — create a new thread + first message
export async function POST(request: Request) {
  try {
    const session = await auth()
    const { name, email, subject, message } = await request.json()

    if (!subject?.trim() || !message?.trim()) {
      return NextResponse.json({ error: 'Brak wymaganych pól' }, { status: 400 })
    }

    const userId = session?.user?.id ? parseInt(session.user.id) : null

    // Validate guest email format if provided
    if (!userId && email?.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(email.trim())) {
        return NextResponse.json({ error: 'Nieprawidłowy format adresu e-mail' }, { status: 400 })
      }
    }

    const thread = await prisma.contactThread.create({
      data: {
        userId,
        guestName: userId ? null : (name?.trim() || 'Anonim'),
        guestEmail: userId ? null : (email?.trim() || null),
        subject: subject.trim(),
        messages: {
          create: {
            authorId: userId,
            guestName: userId ? null : (name?.trim() || 'Anonim'),
            body: message.trim(),
            isAdmin: false,
          },
        },
      },
    })

    // Notify all admins about new contact message
    const admins = await prisma.user.findMany({ where: { isAdmin: true }, select: { id: true } })
    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map(a => ({
          userId: a.id,
          type: 'contact_new',
          title: 'Nowa wiadomość kontaktowa',
          body: `Temat: ${subject.trim()}`,
          link: `/moderate?tab=messages&thread=${thread.id}`,
        })),
      })
    }

    return NextResponse.json({ threadId: thread.id })
  } catch (err) {
    console.error('[contact POST]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

// GET /api/contact — list threads for the current user (or all if admin)
export async function GET() {
  try {
    const session = await auth()
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const userId = parseInt(session.user.id)
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true, isModerator: true } })

    const where = (user?.isAdmin || user?.isModerator) ? {} : { userId }

    const threads = await prisma.contactThread.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: {
        user: { select: { id: true, username: true, avatarUrl: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    })

    return NextResponse.json(threads)
  } catch (err) {
    console.error('[contact GET]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
