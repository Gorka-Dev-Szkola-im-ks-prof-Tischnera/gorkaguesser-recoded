import { NextRequest, NextResponse } from 'next/server'
import { randomBytes } from 'crypto'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { sendEmailChangeEmail } from '@/lib/email'

// Request email change (sends verification to new address)
export async function PATCH(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { email } = await req.json()
    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Podaj adres e-mail' }, { status: 400 })
    }

    const newEmail = email.toLowerCase().trim()
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(newEmail)) {
      return NextResponse.json({ error: 'Nieprawidłowy adres e-mail' }, { status: 400 })
    }

    const existing = await prisma.user.findUnique({ where: { email: newEmail } })
    if (existing) {
      return NextResponse.json({ error: 'Ten adres e-mail jest już zajęty' }, { status: 409 })
    }

    const token = randomBytes(32).toString('hex')
    const expires = new Date(Date.now() + 60 * 60 * 1000) // 1 hour

    await prisma.user.update({
      where: { id: Number(session.user.id) },
      data: { pendingEmail: newEmail, emailChangeToken: token, emailChangeExpires: expires },
    })

    await sendEmailChangeEmail(newEmail, token)

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('email change error', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
