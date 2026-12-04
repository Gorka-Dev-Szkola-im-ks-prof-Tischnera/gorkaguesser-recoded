import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { prisma } from '@/lib/prisma'
import { sendEmailVerificationEmail } from '@/lib/email'
import { findUserByEmail, normalizeEmail } from '@/lib/emailLookup'
import { createRateLimitStore, checkRateLimit } from '@/lib/rateLimit'
import { generateVerificationCode } from '@/lib/verificationCode'

// Max 5 code attempts per email per 10 minutes.
const attemptMap = createRateLimitStore()
const ATTEMPT_LIMIT = 5
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000

function checkAttemptLimit(key: string): boolean {
  return checkRateLimit(attemptMap, key, ATTEMPT_LIMIT, ATTEMPT_WINDOW_MS)
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const email = typeof body.email === 'string' ? normalizeEmail(body.email) : ''
    if (!email) return NextResponse.json({ error: 'Brak adresu e-mail' }, { status: 400 })

    // Case-insensitive, and forgiving of Gmail dots / +tags: older rows keep
    // the address exactly as it was typed (see lib/emailLookup.ts).
    const user = await findUserByEmail(email)
    if (!user) return NextResponse.json({ error: 'Nie znaleziono konta' }, { status: 404 })
    if (user.emailVerified) return NextResponse.json({ ok: true, alreadyVerified: true })

    // Resend flow
    if (body.resend) {
      // Enforce cooldown: reject if previous code was sent less than 58 seconds ago
      const cooldownThreshold = new Date(Date.now() + (30 * 60 - 58) * 1000)
      if (user.emailVerifyExpires && user.emailVerifyExpires > cooldownThreshold) {
        return NextResponse.json({ error: 'Poczekaj przed ponownym wysłaniem' }, { status: 429 })
      }
      const { code: newCode, codeHash: newCodeHash, expires: newExpires } = generateVerificationCode(30 * 60 * 1000)
      await prisma.user.update({
        where: { id: user.id },
        data: { emailVerifyCode: newCodeHash, emailVerifyExpires: newExpires },
      })
      await sendEmailVerificationEmail(user.email, newCode)
      return NextResponse.json({ ok: true })
    }

    // Verify flow: rate-limit to prevent brute-force of the 6-digit code.
    // Keyed on the resolved account, not the typed string: findUserByEmail
    // folds Gmail dots and +tags, so every '+1', '+2', ... variant used to get
    // its own fresh bucket for the same account.
    if (!checkAttemptLimit(`u:${user.id}`)) {
      return NextResponse.json({ error: 'Za dużo prób. Poczekaj 10 minut.' }, { status: 429 })
    }

    const code = (body.code as string)?.trim()
    if (!code) return NextResponse.json({ error: 'Podaj kod weryfikacyjny' }, { status: 400 })

    if (
      !user.emailVerifyCode ||
      !user.emailVerifyExpires ||
      user.emailVerifyExpires < new Date()
    ) {
      return NextResponse.json({ error: 'Kod wygasł. Wyślij nowy kod.' }, { status: 400 })
    }

    const codeHash = createHash('sha256').update(code).digest('hex')
    if (user.emailVerifyCode !== codeHash) {
      return NextResponse.json({ error: 'Nieprawidłowy kod' }, { status: 400 })
    }

    // Clear rate limit on success
    attemptMap.delete(`u:${user.id}`)

    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true, emailVerifyCode: null, emailVerifyExpires: null },
    })

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('verify-email error', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
