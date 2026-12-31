import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { sendEmailChangeEmail } from '@/lib/email'
import { generateVerificationCode } from '@/lib/verificationCode'
import { findUserIdByEmail, normalizeEmail } from '@/lib/emailLookup'
import { checkRateLimit, createRateLimitStore } from '@/lib/rateLimit'

/** Every request writes to an address somebody typed, so one account must not be able to flood it. */
const requests = createRateLimitStore()

// Request email change: sends a 6-digit code to the new address
export async function PATCH(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!checkRateLimit(requests, session.user.id, 6, 15 * 60_000)) {
    return NextResponse.json({ error: 'Za dużo prób, spróbuj za kwadrans' }, { status: 429 })
  }

  try {
    const { email } = await req.json()
    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Podaj adres e-mail' }, { status: 400 })
    }

    const newEmail = normalizeEmail(email)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(newEmail)) {
      return NextResponse.json({ error: 'Nieprawidłowy adres e-mail' }, { status: 400 })
    }

    // Case-insensitive, Gmail-folded: `J.Kowalski@gmail.com` is not a free
    // address just because `jkowalski@gmail.com` is the one already stored.
    const existing = await findUserIdByEmail(newEmail)
    if (existing !== null) {
      return NextResponse.json({ error: 'Ten adres e-mail jest już zajęty' }, { status: 409 })
    }

    const { code, codeHash, expires } = generateVerificationCode(60 * 60 * 1000)

    await prisma.user.update({
      where: { id: Number(session.user.id) },
      data: { pendingEmail: newEmail, emailChangeToken: codeHash, emailChangeExpires: expires },
    })

    await sendEmailChangeEmail(newEmail, code)

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('email change error', err)
    const msg = err instanceof Error ? err.message : String(err)
    const isSmtp = msg.includes('ETIMEDOUT') || msg.includes('ECONNREFUSED') || msg.includes('timeout') || msg.includes('ENOTFOUND')
    if (isSmtp) console.error('SMTP connection failure: check email configuration')
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
