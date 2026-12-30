import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { requireSameOrigin } from '@/lib/originCheck'

async function getActorAndThread(id: number) {
  const session = await auth()
  if (!session?.user?.id) return { error: 'Unauthorized', status: 401 }
  const userId = parseInt(session.user.id)
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true, isModerator: true } })
  const thread = await prisma.contactThread.findUnique({ where: { id } })
  if (!thread) return { error: 'Not found', status: 404 }
  if (!user?.isAdmin && !user?.isModerator && thread.userId !== userId) return { error: 'Forbidden', status: 403 }
  return { userId, isAdmin: user?.isAdmin ?? false, isModerator: user?.isModerator ?? false, thread }
}

// GET /api/contact/threads/[id]: full thread with messages
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await getActorAndThread(parseInt(id))
  if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

  const thread = await prisma.contactThread.findUnique({
    where: { id: parseInt(id) },
    include: {
      user: { select: { id: true, username: true, avatarUrl: true } },
      messages: {
        orderBy: { createdAt: 'asc' },
        include: { author: { select: { id: true, username: true, avatarUrl: true, isAdmin: true } } },
      },
    },
  })

  return NextResponse.json(thread)
}

// PATCH /api/contact/threads/[id]: change status (open/closed/solved)
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const bad = requireSameOrigin(request)
  if (bad) return bad
  const { id } = await params
  const ctx = await getActorAndThread(parseInt(id))
  if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
  if (!ctx.isAdmin && !ctx.isModerator) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { status } = await request.json()
  if (!['open', 'closed', 'solved'].includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
  }

  const updated = await prisma.contactThread.update({ where: { id: parseInt(id) }, data: { status } })

  // Notify the user if they have an account
  if (ctx.thread.userId) {
    const label = status === 'solved' ? 'rozwiązana' : status === 'closed' ? 'zamknięta' : 'ponownie otwarta'
    await prisma.notification.create({
      data: {
        userId: ctx.thread.userId,
        type: 'contact_status',
        title: 'Aktualizacja zgłoszenia',
        body: `Twoje zgłoszenie "${ctx.thread.subject}" zostało ${label}.`,
        link: `/contact?rozmowa=${ctx.thread.id}`,
      },
    })
  }

  return NextResponse.json(updated)
}
