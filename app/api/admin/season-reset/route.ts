import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const user = await prisma.user.findUnique({
    where: { id: parseInt(session.user.id) },
    select: { isAdmin: true },
  })
  if (!user?.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await request.json().catch(() => ({}))
  const snapshotTop = Math.min(500, Math.max(10, (body.snapshotTop as number) ?? 100))

  try {
    // Find or bootstrap current season
    let currentSeason = await prisma.season.findFirst({ where: { endedAt: null } })
    if (!currentSeason) {
      currentSeason = await prisma.season.create({ data: { number: 1 } })
    }

    // Get top users for snapshot
    const topUsers = await prisma.user.findMany({
      orderBy: [{ level: 'desc' }, { totalScore: 'desc' }],
      take: snapshotTop,
      select: { id: true, username: true, avatarUrl: true, level: true, totalScore: true, gamesPlayed: true, wins: true },
    })

    const now = new Date()
    const nextNumber = currentSeason.number + 1
    const closedSeasonId = currentSeason.id

    await prisma.$transaction([
      // Snapshot top users
      prisma.seasonLeaderboardEntry.createMany({
        data: topUsers.map((u, i) => ({
          seasonId: closedSeasonId,
          userId: u.id,
          username: u.username,
          avatarUrl: u.avatarUrl,
          level: u.level,
          totalScore: u.totalScore,
          gamesPlayed: u.gamesPlayed,
          wins: u.wins,
          rank: i + 1,
        })),
      }),

      // Close current season
      prisma.season.update({
        where: { id: closedSeasonId },
        data: { endedAt: now },
      }),

      // Open next season
      prisma.season.create({
        data: { number: nextNumber, startedAt: now },
      }),

      // Reset user stats (coins/gems/cosmetics kept)
      prisma.user.updateMany({
        data: { level: 1, experience: 0, totalScore: 0, gamesPlayed: 0, wins: 0 },
      }),

      // Clear battle pass claimed rewards so they can be re-earned
      prisma.claimedReward.deleteMany({}),
    ])

    return NextResponse.json({
      success: true,
      closedSeason: currentSeason.number,
      newSeason: nextNumber,
      snapshotCount: topUsers.length,
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
