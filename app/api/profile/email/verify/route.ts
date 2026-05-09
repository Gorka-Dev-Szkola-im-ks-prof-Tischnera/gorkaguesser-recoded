import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const attemptMap = new Map<string, { count: number; resetAt: number }>()
const ATTEMPT_LIMIT = 5
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000

function checkAttemptLimit(key: string): boolean {
  const now = Date.now()
  for (const [k, v] of attemptMap) { if (v.resetAt < now) attemptMap.delete(k) }
  const entry = attemptMap.get(key)
  if (!entry) { attemptMap.set(key, { count: 1, resetAt: now + ATTEMPT_WINDOW_MS }); return true }
  if (entry.count >= ATTEMPT_LIMIT) return false
  entry.count++
  return true
}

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

    await prisma.user.update({
      where: { id: user.id },
      data: {
        email: user.pendingEmail,
        pendingEmail: null,
        emailChangeToken: null,
        emailChangeExpires: null,
      },
    })

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('email verify error', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
