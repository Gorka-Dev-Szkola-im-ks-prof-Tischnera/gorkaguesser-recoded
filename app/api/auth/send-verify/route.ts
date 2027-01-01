import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { sendEmailVerificationEmail } from '@/lib/email'
import { generateVerificationCode } from '@/lib/verificationCode'

export async function POST() {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // By id, and the address out of the row: the one in the session is as old as the sign-in, and some accounts have none.
  const user = await prisma.user.findUnique({
    where: { id: Number(session.user.id) },
    select: { id: true, email: true, emailVerified: true, emailVerifyExpires: true },
  })

  if (!user) return NextResponse.json({ error: 'Nie znaleziono użytkownika' }, { status: 404 })
  if (!user.email) return NextResponse.json({ error: 'To konto nie ma adresu e-mail' }, { status: 400 })
  if (user.emailVerified) return NextResponse.json({ error: 'E-mail już zweryfikowany' }, { status: 400 })

  // Rate limit: 1 send per 58 seconds.
  // sentAt = emailVerifyExpires - 30min, so sentAt < 58s ago means expires > now + (30min - 58s)
  if (user.emailVerifyExpires && user.emailVerifyExpires.getTime() > Date.now() + (30 * 60 - 58) * 1000) {
    return NextResponse.json({ error: 'Poczekaj chwilę przed ponownym wysłaniem' }, { status: 429 })
  }

  const { code, codeHash, expires } = generateVerificationCode(30 * 60 * 1000)

  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerifyCode: codeHash, emailVerifyExpires: expires },
  })

  await sendEmailVerificationEmail(user.email, code)

  return NextResponse.json({ ok: true })
}
