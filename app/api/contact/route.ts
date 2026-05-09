import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const contactSchema = z.object({
  name: z.string().max(100).optional(),
  email: z.string().max(254).optional(),
  subject: z.string().min(1, 'Brak tematu').max(200),
  message: z.string().min(1, 'Brak wiadomości').max(5000),
})

const contactRateMap = new Map<string, { count: number; resetAt: number }>()

function checkContactRate(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  for (const [k, v] of contactRateMap) { if (v.resetAt < now) contactRateMap.delete(k) }
  const entry = contactRateMap.get(key)
  if (!entry) { contactRateMap.set(key, { count: 1, resetAt: now + windowMs }); return true }
  if (entry.count >= limit) return false
  entry.count++
  return true
}

// POST /api/contact — create a new thread + first message
export async function POST(request: Request) {
  try {
    const session = await auth()
    const body = contactSchema.safeParse(await request.json())
    if (!body.success) {
      return NextResponse.json({ error: body.error.issues[0].message }, { status: 400 })
    }
    const { name, email, subject, message } = body.data

    const userId = session?.user?.id ? parseInt(session.user.id) : null

    // Rate limiting: 3 per 10 min for guests, 10 per hour for authenticated users
    const rateKey = userId ? `user:${userId}` : `ip:${request.headers.get('x-forwarded-for') ?? 'unknown'}`
    const [limit, windowMs] = userId ? [10, 60 * 60 * 1000] : [3, 10 * 60 * 1000]
    if (!checkContactRate(rateKey, limit, windowMs)) {
      return NextResponse.json({ error: 'Zbyt wiele wiadomości. Poczekaj chwilę.' }, { status: 429 })
    }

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
