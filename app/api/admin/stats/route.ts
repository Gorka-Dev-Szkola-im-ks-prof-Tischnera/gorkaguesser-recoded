import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await auth()
  if (!session?.user.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const [totalUsers, totalGames, totalPanoramas, hardestPanoramas] = await Promise.all([
      prisma.user.count(),
      prisma.gameSession.count({ where: { status: 'completed' } }),
      prisma.panorama.count({ where: { isActive: true } }),
      prisma.gameRound.groupBy({
        by: ['panoramaId'],
        _avg: { score: true },
        _count: { id: true },
        orderBy: { _avg: { score: 'asc' } },
        take: 5,
      }),
    ])

    const panoramaNames = await prisma.panorama.findMany({
      where: { id: { in: hardestPanoramas.map(r => r.panoramaId) } },
      select: { id: true, name: true },
    })
    const nameMap = new Map(panoramaNames.map(p => [p.id, p.name]))
    const hardestWithNames = hardestPanoramas.map(r => ({
      panoramaId: r.panoramaId,
      name: nameMap.get(r.panoramaId) ?? '?',
      avgScore: Math.round(r._avg.score ?? 0),
      guesses: r._count.id,
    }))

    return NextResponse.json({ totalUsers, totalGames, totalPanoramas, hardestPanoramas: hardestWithNames })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
