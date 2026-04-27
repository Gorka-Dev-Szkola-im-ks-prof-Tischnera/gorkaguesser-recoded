import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { code } = await req.json()
    if (!code || typeof code !== 'string') {
      return NextResponse.json({ error: 'Podaj kod weryfikacyjny' }, { status: 400 })
    }

    const user = await prisma.user.findUnique({ where: { id: Number(session.user.id) } })
    if (!user) return NextResponse.json({ error: 'Nie znaleziono użytkownika' }, { status: 404 })

    if (!user.emailChangeToken || !user.emailChangeExpires || !user.pendingEmail) {
      return NextResponse.json({ error: 'Brak oczekującej zmiany e-mail' }, { status: 400 })
    }

    if (user.emailChangeExpires < new Date()) {
      return NextResponse.json({ error: 'Kod wygasł. Wyślij nową prośbę.' }, { status: 400 })
    }

    if (user.emailChangeToken !== code.trim()) {
      return NextResponse.json({ error: 'Nieprawidłowy kod' }, { status: 400 })
    }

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
