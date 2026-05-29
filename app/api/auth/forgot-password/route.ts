import { NextRequest, NextResponse } from 'next/server'
import { randomBytes, createHash } from 'crypto'
import { prisma } from '@/lib/prisma'
import { sendPasswordResetEmail } from '@/lib/email'
import { createRateLimitStore, checkRateLimit } from '@/lib/rateLimit'

// Max 3 requests per IP per 10 minutes.
const rateLimitMap = createRateLimitStore()
const RATE_LIMIT = 3
const RATE_WINDOW_MS = 10 * 60 * 1000

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? req.headers.get('x-real-ip') ?? 'unknown'
    if (!checkRateLimit(rateLimitMap, ip, RATE_LIMIT, RATE_WINDOW_MS)) {
      return NextResponse.json({ error: 'Za dużo prób. Spróbuj ponownie za 10 minut.' }, { status: 429 })
    }

    const { email } = await req.json()
    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Podaj adres e-mail' }, { status: 400 })
    }

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } })

    // Always return success to prevent user enumeration
    if (!user) {
      return NextResponse.json({ ok: true })
    }

    const token = randomBytes(32).toString('hex')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    const expires = new Date(Date.now() + 30 * 60 * 1000) // 30 minutes

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordResetToken: tokenHash, passwordResetExpires: expires },
    })

    await sendPasswordResetEmail(user.email, token)

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('forgot-password error', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
