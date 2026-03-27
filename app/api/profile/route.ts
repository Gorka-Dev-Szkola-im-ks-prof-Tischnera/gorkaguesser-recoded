import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { xpProgress } from '@/lib/levelUtils'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const user = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id) },
      select: {
        id: true, username: true, email: true, bio: true, instagram: true, discord: true,
        avatarUrl: true, bannerUrl: true, coins: true, gems: true, totalScore: true, level: true,
        experience: true, gamesPlayed: true, wins: true, versusWins: true,
        isAdmin: true, createdAt: true,
      },
    })
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    return NextResponse.json({ ...user, xpProgress: xpProgress(user.level, user.experience) })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

const updateSchema = z.object({
  bio: z.string().max(300).optional(),
  instagram: z.string().max(50).optional(),
  discord: z.string().max(50).optional(),
})

export async function PUT(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = updateSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })

    const user = await prisma.user.update({
      where: { id: parseInt(session.user.id) },
      data: parsed.data,
      select: { id: true, bio: true, instagram: true, discord: true },
    })
    return NextResponse.json(user)
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
