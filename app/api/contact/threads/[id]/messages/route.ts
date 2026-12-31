import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { requireSameOrigin } from '@/lib/originCheck'

// POST /api/contact/threads/[id]/messages: send a reply
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const bad = requireSameOrigin(request)
  if (bad) return bad
  try {
    const { id } = await params
    const threadId = parseInt(id)

    const session = await auth()
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const userId = parseInt(session.user.id)

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true, isModerator: true, username: true } })
    const thread = await prisma.contactThread.findUnique({ where: { id: threadId } })
    if (!thread) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (!user?.isAdmin && !user?.isModerator && thread.userId !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    if (thread.status === 'closed') {
      return NextResponse.json({ error: 'Wątek jest zamknięty' }, { status: 409 })
    }

    let body: string
    try {
      ;({ body } = z.object({ body: z.string().min(1).max(5000).trim() }).parse(await request.json()))
    } catch {
      return NextResponse.json({ error: 'Brak treści (max 5000 znaków)' }, { status: 400 })
    }

    const isStaff = !!(user?.isAdmin || user?.isModerator)

    const message = await prisma.contactMessage.create({
      data: { threadId, authorId: userId, body, isAdmin: isStaff },
      include: { author: { select: { id: true, username: true, avatarUrl: true, isAdmin: true } } },
    })

    // Bump thread updatedAt
    await prisma.contactThread.update({ where: { id: threadId }, data: { updatedAt: new Date() } })

    // Notify the other side
    if (isStaff && thread.userId && thread.userId !== userId) {
      // Staff replied, notify the user
      await prisma.notification.create({
        data: {
          userId: thread.userId,
          type: 'contact_reply',
          title: 'Odpowiedź na Twoje zgłoszenie',
          body: `Moderator odpowiedział na Twoje zgłoszenie: "${thread.subject}"`,
          link: `/contact?rozmowa=${thread.id}`,
        },
      })
    } else if (!isStaff) {
      // User replied, notify admins
      const admins = await prisma.user.findMany({ where: { isAdmin: true }, select: { id: true } })
      if (admins.length > 0) {
        await prisma.notification.createMany({
          data: admins.map(a => ({
            userId: a.id,
            type: 'contact_reply',
            title: 'Nowa odpowiedź w zgłoszeniu',
            body: `${user?.username} odpowiedział w zgłoszeniu: "${thread.subject}"`,
            link: `/moderate?tab=messages&thread=${threadId}`,
          })),
        })
      }
    }

    return NextResponse.json(message)
  } catch (err) {
    console.error('[contact messages POST]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
