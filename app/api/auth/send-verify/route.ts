import { NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { sendEmailVerificationEmail } from '@/lib/email'

export async function POST() {
  const session = await auth()
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true, emailVerified: true, emailVerifyExpires: true },
  })

  if (!user) return NextResponse.json({ error: 'Nie znaleziono użytkownika' }, { status: 404 })
  if (user.emailVerified) return NextResponse.json({ error: 'E-mail już zweryfikowany' }, { status: 400 })

  // Rate limit: 1 send per 58 seconds.
  // sentAt = emailVerifyExpires - 30min, so sentAt < 58s ago means expires > now + (30min - 58s)
  if (user.emailVerifyExpires && user.emailVerifyExpires.getTime() > Date.now() + (30 * 60 - 58) * 1000) {
    return NextResponse.json({ error: 'Poczekaj chwilę przed ponownym wysłaniem' }, { status: 429 })
  }

  const code = String(Math.floor(100000 + Math.random() * 900000))
  const codeHash = createHash('sha256').update(code).digest('hex')
  const expires = new Date(Date.now() + 30 * 60 * 1000)

  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerifyCode: codeHash, emailVerifyExpires: expires },
  })

  await sendEmailVerificationEmail(session.user.email, code)

  return NextResponse.json({ ok: true })
}
