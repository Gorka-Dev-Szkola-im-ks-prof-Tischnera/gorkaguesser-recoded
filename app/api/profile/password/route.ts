import { NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'Nowe hasło musi mieć min. 8 znaków'),
})

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })

    const user = await prisma.user.findUnique({ where: { id: parseInt(session.user.id) } })
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash)
    if (!valid) return NextResponse.json({ error: 'Nieprawidłowe obecne hasło' }, { status: 401 })

    const newHash = await bcrypt.hash(parsed.data.newPassword, 12)
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: newHash } })

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
