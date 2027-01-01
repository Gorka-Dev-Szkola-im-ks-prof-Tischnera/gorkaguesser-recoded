import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'

export async function POST(req: NextRequest) {
  try {
    const { token, password } = await req.json()
    if (!token || !password) {
      return NextResponse.json({ error: 'Brakujące dane' }, { status: 400 })
    }
    if (password.length < 8) {
      return NextResponse.json({ error: 'Hasło musi mieć co najmniej 8 znaków' }, { status: 400 })
    }

    const tokenHash = createHash('sha256').update(String(token)).digest('hex')
    const user = await prisma.user.findFirst({
      where: {
        passwordResetToken: tokenHash,
        passwordResetExpires: { gt: new Date() },
      },
    })

    if (!user) {
      return NextResponse.json({ error: 'Link jest nieważny lub wygasł' }, { status: 400 })
    }

    const hash = await bcrypt.hash(password, 12)
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: hash,
        // A reset proves control of the mailbox, and the account now has a
        // password somebody knows. For an account created by the GorkaAPI
        // login this is the moment it stops depending on that link alone.
        hasPassword: true,
        // For the same reason the address needs no code any more.
        emailVerified: true,
        emailVerifyCode: null,
        emailVerifyExpires: null,
        passwordResetToken: null,
        passwordResetExpires: null,
      },
    })

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('reset-password error', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
