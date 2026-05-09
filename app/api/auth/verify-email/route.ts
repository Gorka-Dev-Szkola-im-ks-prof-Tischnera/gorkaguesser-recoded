import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { prisma } from '@/lib/prisma'
import { sendEmailVerificationEmail } from '@/lib/email'

// Rate limit: max 5 code attempts per email per 10 minutes
// NOTE: in-memory — per-instance only. Adequate for single-server deployments;
// replace with Redis if running multiple replicas.
const attemptMap = new Map<string, { count: number; resetAt: number }>()
const ATTEMPT_LIMIT = 5
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000

function checkAttemptLimit(key: string): boolean {
  const now = Date.now()
  for (const [k, v] of attemptMap) {
    if (v.resetAt < now) attemptMap.delete(k)
  }
  const entry = attemptMap.get(key)
  if (!entry) {
    attemptMap.set(key, { count: 1, resetAt: now + ATTEMPT_WINDOW_MS })
    return true
  }
  if (entry.count >= ATTEMPT_LIMIT) return false
  entry.count++
  return true
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const email = (body.email as string)?.toLowerCase().trim()
    if (!email) return NextResponse.json({ error: 'Brak adresu e-mail' }, { status: 400 })

    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) return NextResponse.json({ error: 'Nie znaleziono konta' }, { status: 404 })
    if (user.emailVerified) return NextResponse.json({ ok: true, alreadyVerified: true })

    // Resend flow
    if (body.resend) {
      // Enforce cooldown: reject if previous code was sent less than 58 seconds ago
      const cooldownThreshold = new Date(Date.now() + (30 * 60 - 58) * 1000)
      if (user.emailVerifyExpires && user.emailVerifyExpires > cooldownThreshold) {
        return NextResponse.json({ error: 'Poczekaj przed ponownym wysłaniem' }, { status: 429 })
      }
      const newCode = String(Math.floor(100000 + Math.random() * 900000))
      const newCodeHash = createHash('sha256').update(newCode).digest('hex')
      const newExpires = new Date(Date.now() + 30 * 60 * 1000)
      await prisma.user.update({
        where: { id: user.id },
        data: { emailVerifyCode: newCodeHash, emailVerifyExpires: newExpires },
      })
      await sendEmailVerificationEmail(email, newCode)
      return NextResponse.json({ ok: true })
    }

    // Verify flow — rate-limit by email to prevent brute-force of 6-digit code
    if (!checkAttemptLimit(email)) {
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
    attemptMap.delete(email)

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
