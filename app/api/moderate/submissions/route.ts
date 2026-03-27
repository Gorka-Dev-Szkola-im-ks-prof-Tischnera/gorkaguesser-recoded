import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

async function requireMod() {
  const session = await auth()
  if (!session?.user?.id) return null
  if (!session.user.isAdmin && !session.user.isModerator) return null
  return session
}

export async function GET() {
  if (!(await requireMod())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const submissions = await prisma.panorama.findMany({
      where: { status: 'pending' },
      orderBy: { createdAt: 'asc' },
      include: { uploadedBy: { select: { username: true } } },
    })
    return NextResponse.json(submissions)
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
