import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { findUserIdByEmail } from '@/lib/emailLookup'
import { createRateLimitStore, checkRateLimit } from '@/lib/rateLimit'

const attemptMap = createRateLimitStore()
const ATTEMPT_LIMIT = 5
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000

function checkAttemptLimit(key: string): boolean {
  return checkRateLimit(attemptMap, key, ATTEMPT_LIMIT, ATTEMPT_WINDOW_MS)
}

const taken = () => NextResponse.json({ error: 'Ten adres e-mail jest już zajęty' }, { status: 409 })

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const userId = Number(session.user.id)
  if (!checkAttemptLimit(String(userId))) {
    return NextResponse.json({ error: 'Za dużo prób. Poczekaj 10 minut.' }, { status: 429 })
  }

  try {
    const { code } = await req.json()
    if (!code || typeof code !== 'string') {
      return NextResponse.json({ error: 'Podaj kod weryfikacyjny' }, { status: 400 })
    }

    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user) return NextResponse.json({ error: 'Nie znaleziono użytkownika' }, { status: 404 })

    if (!user.emailChangeToken || !user.emailChangeExpires || !user.pendingEmail) {
      return NextResponse.json({ error: 'Brak oczekującej zmiany e-mail' }, { status: 400 })
    }

    if (user.emailChangeExpires < new Date()) {
      return NextResponse.json({ error: 'Kod wygasł. Wyślij nową prośbę.' }, { status: 400 })
    }

    const codeHash = createHash('sha256').update(code.trim()).digest('hex')
    if (user.emailChangeToken !== codeHash) {
      return NextResponse.json({ error: 'Nieprawidłowy kod' }, { status: 400 })
    }

    attemptMap.delete(String(userId))

    // It was free when the code was sent. Somebody else can have it by now.
    const holder = await findUserIdByEmail(user.pendingEmail)
    if (holder !== null && holder !== user.id) return taken()

    await prisma.user.update({
      where: { id: user.id },
      data: {
        email: user.pendingEmail,
        pendingEmail: null,
        emailChangeToken: null,
        emailChangeExpires: null,
        // The code came to the new address, so it is confirmed. Without this a player who mistyped the first one stays on /verify-required.
        emailVerified: true,
        emailVerifyCode: null,
        emailVerifyExpires: null,
      },
    })

    return NextResponse.json({ ok: true })
  } catch (err) {
    if ((err as { code?: string } | null)?.code === 'P2002') return taken()
    console.error('email verify error', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
