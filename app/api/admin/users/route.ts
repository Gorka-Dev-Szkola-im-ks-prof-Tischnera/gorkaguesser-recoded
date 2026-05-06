import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/adminAuth'

const PAGE_SIZE = 50

export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const pageParam = req.nextUrl.searchParams.get('page')
    const page = Math.max(1, parseInt(pageParam ?? '1') || 1)
    const skip = (page - 1) * PAGE_SIZE

    const [users, total] = await prisma.$transaction([
      prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: PAGE_SIZE,
        select: { id: true, username: true, displayName: true, email: true, isAdmin: true, isModerator: true, isBanned: true, banReason: true, createdAt: true, gamesPlayed: true, coins: true, gems: true },
      }),
      prisma.user.count(),
    ])

    return NextResponse.json({ users, total, page, pageSize: PAGE_SIZE })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
