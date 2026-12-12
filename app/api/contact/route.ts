import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { requireSameOrigin } from '@/lib/originCheck'
import { createRateLimitStore, checkRateLimit, clientIp } from '@/lib/rateLimit'
import { verifyTurnstile } from '@/lib/turnstile'
import {
  CONTACT_CATEGORY_SLUGS,
  DEFAULT_CONTACT_CATEGORY,
  contactCategoryMeta,
} from '@/app/(app)/contact/categories'

const contactSchema = z.object({
  name: z.string().max(100).optional(),
  email: z.string().max(254).optional(),
  /**
   * What the ticket is about (app/(app)/contact/categories.ts). Optional so an
   * older client that only sends a subject still works; it lands in 'inne'.
   */
  category: z.enum(CONTACT_CATEGORY_SLUGS, { error: 'Wybierz, czego dotyczy wiadomość' })
    .optional(),
  /**
   * Free-text subject. Optional now: the category chip says what the ticket is
   * about, and the subject falls back to the category's own wording.
   */
  subject: z.string().max(200).optional(),
  /** "Zgłoszenie gracza" only: the nick being reported, folded into the subject. */
  reportedPlayer: z.string().max(40).optional(),
  message: z.string().trim().min(1, 'Brak wiadomości').max(5000),
  /** Cloudflare Turnstile token; required from guests, ignored for players. */
  captchaToken: z.string().max(4096).optional(),
})

const contactRateMap = createRateLimitStore()

function checkContactRate(key: string, limit: number, windowMs: number): boolean {
  return checkRateLimit(contactRateMap, key, limit, windowMs)
}

// POST /api/contact: create a new thread + first message.
//
// Public (proxy.ts lists '/api/contact' exactly): every legal page sends
// logged-out visitors here, and a ban appeal has to be possible without a
// working session. Guests pay with a Turnstile check on top of the IP rate
// limit; signed-in players are rate-limited per account.
export async function POST(request: Request) {
  // A thread is created on the strength of the session cookie alone, so a page
  // somewhere else must not be able to file one in a signed-in visitor's name.
  // The form posts with fetch, which always sends Origin.
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return wrongOrigin

  try {
    const session = await auth()
    const body = contactSchema.safeParse(await request.json().catch(() => null))
    if (!body.success) {
      return NextResponse.json({ error: body.error.issues[0]?.message ?? 'Nieprawidłowe dane' }, { status: 400 })
    }
    const { name, email, message, captchaToken } = body.data
    const category = body.data.category ?? DEFAULT_CONTACT_CATEGORY
    const reported = category === 'gracz' ? body.data.reportedPlayer?.trim().replace(/^@+/, '') : ''
    const subject = [
      body.data.subject?.trim() || contactCategoryMeta(category).subject,
      reported ? `@${reported}` : '',
    ].filter(Boolean).join(': ').slice(0, 200)

    const userId = session?.user?.id ? parseInt(session.user.id) : null

    // Rate limiting: 3 per 10 min for guests, 10 per hour for authenticated users
    const rateKey = userId ? `user:${userId}` : `ip:${clientIp(request.headers)}`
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

    // Guests only: the cheap checks above run first, so a malformed form never
    // spends a Turnstile token.
    if (!userId) {
      const rawIp = clientIp(request.headers)
      const captcha = await verifyTurnstile(captchaToken, rawIp === 'unknown' ? null : rawIp, 'contact')
      if (!captcha.ok) {
        return NextResponse.json({ error: captcha.error, captcha: true }, { status: 400 })
      }
    }

    const thread = await prisma.contactThread.create({
      data: {
        userId,
        guestName: userId ? null : (name?.trim() || 'Anonim'),
        guestEmail: userId ? null : (email?.trim() || null),
        subject,
        category,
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
          body: `${contactCategoryMeta(category).label} · ${subject}`,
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

// GET /api/contact: list threads for the current user (or all if admin)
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
