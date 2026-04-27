import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sendEmailVerificationEmail } from '@/lib/email'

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
      const newCode = String(Math.floor(100000 + Math.random() * 900000))
      const newExpires = new Date(Date.now() + 30 * 60 * 1000)
      await prisma.user.update({
        where: { id: user.id },
        data: { emailVerifyCode: newCode, emailVerifyExpires: newExpires },
      })
      await sendEmailVerificationEmail(email, newCode)
      return NextResponse.json({ ok: true })
    }

    // Verify flow
    const code = (body.code as string)?.trim()
    if (!code) return NextResponse.json({ error: 'Podaj kod weryfikacyjny' }, { status: 400 })

    if (
      !user.emailVerifyCode ||
      !user.emailVerifyExpires ||
      user.emailVerifyExpires < new Date()
    ) {
      return NextResponse.json({ error: 'Kod wygasł. Wyślij nowy kod.' }, { status: 400 })
    }

    if (user.emailVerifyCode !== code) {
      return NextResponse.json({ error: 'Nieprawidłowy kod' }, { status: 400 })
    }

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
