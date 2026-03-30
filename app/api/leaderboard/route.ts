import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const VALID_SORTS = ['level', 'totalScore', 'coins', 'gamesPlayed'] as const
type SortField = (typeof VALID_SORTS)[number]

const SORT_LABELS: Record<SortField, string> = {
  level: 'Poziom',
  totalScore: 'Wynik',
  coins: 'Monety',
  gamesPlayed: 'Gry',
}

export async function GET(request: Request) {
  const session = await auth()
  const { searchParams } = new URL(request.url)
  const sort = (searchParams.get('sort') ?? 'level') as SortField
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1'))
  const limit = 20

  if (!VALID_SORTS.includes(sort)) {
    return NextResponse.json({ error: 'Invalid sort' }, { status: 400 })
  }

  try {
    const [total, users] = await Promise.all([
      prisma.user.count(),
      prisma.user.findMany({
        orderBy: { [sort]: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          username: true,
          avatarUrl: true,
          level: true,
          totalScore: true,
          coins: true,
          gamesPlayed: true,
          isAdmin: true,
          isModerator: true,
          equippedFrameId: true,
        },
      }),
    ])

    // Find caller's rank if logged in
    let callerRank: number | null = null
    let callerEntry: (typeof users)[0] | null = null
    if (session) {
      const callerId = parseInt(session.user.id)
      const allAbove = await prisma.user.count({
        where: { [sort]: { gt: (await prisma.user.findUnique({ where: { id: callerId }, select: { [sort]: true } }))![sort] } },
      })
      callerRank = allAbove + 1
      callerEntry = users.find((u) => u.id === callerId) ?? null
    }

    // Resolve frame images for users that have them equipped
    const frameIds = [...new Set(users.map((u) => u.equippedFrameId).filter(Boolean) as number[])]
    const frames = frameIds.length
      ? await prisma.shopItem.findMany({ where: { id: { in: frameIds } }, select: { id: true, imageUrl: true } })
      : []
    const frameMap = new Map(frames.map((f) => [f.id, f.imageUrl]))

    return NextResponse.json({
      users: users.map((u, i) => ({ ...u, rank: (page - 1) * limit + i + 1, frameImageUrl: u.equippedFrameId ? frameMap.get(u.equippedFrameId) ?? null : null })),
      total,
      page,
      pages: Math.ceil(total / limit),
      sort,
      sortLabel: SORT_LABELS[sort],
      callerRank,
      callerEntry,
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
