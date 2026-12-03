import { NextRequest, NextResponse } from 'next/server'
import { randomBytes, createHash } from 'crypto'
import { prisma } from '@/lib/prisma'
import { sendPasswordResetEmail } from '@/lib/email'
import { findUserByEmail } from '@/lib/emailLookup'
import { createRateLimitStore, checkRateLimit, clientIp } from '@/lib/rateLimit'

// Max 3 requests per IP per 10 minutes.
const rateLimitMap = createRateLimitStore()
const RATE_LIMIT = 3
const RATE_WINDOW_MS = 10 * 60 * 1000

// Per account too: an IP limit alone does not stop someone with many addresses
// from flooding one victim's inbox with reset mails.
const perUserMap = createRateLimitStore()
const PER_USER_LIMIT = 3
const PER_USER_WINDOW_MS = 60 * 60 * 1000

export async function POST(req: NextRequest) {
  try {
    const ip = clientIp(req.headers)
    if (!checkRateLimit(rateLimitMap, ip, RATE_LIMIT, RATE_WINDOW_MS)) {
      return NextResponse.json({ error: 'Za dużo prób. Spróbuj ponownie za 10 minut.' }, { status: 429 })
    }

    const { email } = await req.json()
    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Podaj adres e-mail' }, { status: 400 })
    }

    // Case-insensitive, and forgiving of Gmail dots / +tags: older rows keep
    // the address exactly as it was typed years ago (see lib/emailLookup.ts).
    const user = await findUserByEmail(email)

    // Always return success to prevent user enumeration
    if (!user) {
      return NextResponse.json({ ok: true })
    }
    // Same answer as success, so the limit does not reveal that the account exists.
    if (!checkRateLimit(perUserMap, `u:${user.id}`, PER_USER_LIMIT, PER_USER_WINDOW_MS)) {
      return NextResponse.json({ ok: true })
    }

    const token = randomBytes(32).toString('hex')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    const expires = new Date(Date.now() + 30 * 60 * 1000) // 30 minutes

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordResetToken: tokenHash, passwordResetExpires: expires },
    })

    // Sent to the stored address, not the one typed: they name the same inbox,
    // and the stored one is the address the player actually verified.
    await sendPasswordResetEmail(user.email, token)

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('forgot-password error', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
