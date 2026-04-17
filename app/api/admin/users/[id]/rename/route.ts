import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { containsProfanity } from '@/lib/profanity'

const schema = z.object({
  username: z.string().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/, 'Tylko litery, cyfry i _'),
})

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await params
  const userId = parseInt(id)
  if (isNaN(userId)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

  try {
    const body = schema.safeParse(await request.json())
    if (!body.success) return NextResponse.json({ error: body.error.issues[0].message }, { status: 400 })

    const { username } = body.data

    if (containsProfanity(username)) {
      return NextResponse.json({ error: 'Niedozwolona nazwa użytkownika' }, { status: 400 })
    }

    const conflict = await prisma.user.findFirst({ where: { username, NOT: { id: userId } } })
    if (conflict) return NextResponse.json({ error: 'Nazwa już zajęta' }, { status: 409 })

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { username },
      select: { id: true, username: true },
    })
    return NextResponse.json(updated)
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
