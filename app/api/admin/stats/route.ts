import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

function startOfToday() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

function daysAgo(n: number) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  d.setHours(0, 0, 0, 0)
  return d
}

export async function GET() {
  const session = await auth()
  if (!session?.user.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const thirtyDaysAgo = daysAgo(30)
    const sevenDaysAgo = daysAgo(7)
    const today = startOfToday()

    // ── Batch 1: scalar counters ──────────────────────────────────────────
    const [
      totalUsers,
      totalGames,
      totalPanoramas,
      playtimeAgg,
      economyAgg,
      totalInventoryItems,
      totalAdRewards,
      totalQuestCompletions,
      totalQuestClaims,
      versusGamesAgg,
      bannedUsers,
      activeToday,
      activeLast7Days,
      activeLast30Days,
      roundsAgg,
      coinsEarnedAgg,
      versusWinsAgg,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.gameSession.count({ where: { status: 'completed' } }),
      prisma.panorama.count({ where: { isActive: true } }),
      prisma.user.aggregate({ _sum: { totalPlaytimeMs: true } }),
      prisma.user.aggregate({ _sum: { coins: true, gems: true } }),
      prisma.userInventory.count(),
      prisma.adReward.count(),
      prisma.userQuest.count({ where: { completed: true } }),
      prisma.userQuest.count({ where: { completed: true, claimedAt: { not: null } } }),
      prisma.gameSession.aggregate({
        where: { mode: 'versus', status: 'completed' },
        _count: { id: true },
      }),
      prisma.user.count({ where: { isBanned: true } }),
      prisma.user.count({ where: { lastActiveAt: { gte: today } } }),
      prisma.user.count({ where: { lastActiveAt: { gte: sevenDaysAgo } } }),
      prisma.user.count({ where: { lastActiveAt: { gte: thirtyDaysAgo } } }),
      prisma.gameRound.aggregate({ _count: { id: true }, _avg: { score: true, distance: true } }),
      prisma.gameSession.aggregate({ _sum: { coinsEarned: true }, where: { status: 'completed' } }),
      prisma.user.aggregate({ _sum: { versusWins: true } }),
    ])

    // ── Batch 2: time-series (raw SQL, last 30 days) ──────────────────────
    const [registrationsRaw, gamesRaw, dauRaw, coinsPerDayRaw] = await Promise.all([
      prisma.$queryRaw<{ date: string; count: bigint }[]>`
        SELECT TO_CHAR(DATE("createdAt"), 'YYYY-MM-DD') AS date, COUNT(*)::bigint AS count
        FROM "User"
        WHERE "createdAt" >= ${thirtyDaysAgo}
        GROUP BY DATE("createdAt")
        ORDER BY DATE("createdAt") ASC`,

      prisma.$queryRaw<{ date: string; count: bigint }[]>`
        SELECT TO_CHAR(DATE("completedAt"), 'YYYY-MM-DD') AS date, COUNT(*)::bigint AS count
        FROM "GameSession"
        WHERE status = 'completed' AND "completedAt" >= ${thirtyDaysAgo}
        GROUP BY DATE("completedAt")
        ORDER BY DATE("completedAt") ASC`,

      prisma.$queryRaw<{ date: string; count: bigint }[]>`
        SELECT TO_CHAR(DATE("lastActiveAt"), 'YYYY-MM-DD') AS date, COUNT(*)::bigint AS count
        FROM "User"
        WHERE "lastActiveAt" >= ${thirtyDaysAgo} AND "lastActiveAt" IS NOT NULL
        GROUP BY DATE("lastActiveAt")
        ORDER BY DATE("lastActiveAt") ASC`,

      prisma.$queryRaw<{ date: string; coins: bigint; xp: bigint }[]>`
        SELECT
          TO_CHAR(DATE("completedAt"), 'YYYY-MM-DD') AS date,
          SUM("coinsEarned")::bigint AS coins,
          SUM("xpEarned")::bigint AS xp
        FROM "GameSession"
        WHERE status = 'completed' AND "completedAt" >= ${thirtyDaysAgo}
        GROUP BY DATE("completedAt")
        ORDER BY DATE("completedAt") ASC`,
    ])

    // ── Hardest panoramas (top 10, min 3 guesses) ─────────────────────────
    const hardestRaw = await prisma.$queryRaw<{
      panoramaId: number
      name: string
      floor: number
      building: string
      avgScore: number
      avgDistance: number | null
      totalGuesses: bigint
      wrongFloorCount: bigint
    }[]>`
      SELECT
        gr."panoramaId",
        p.name,
        p.floor,
        p.building,
        ROUND(AVG(gr.score))::int AS "avgScore",
        ROUND(AVG(gr.distance)::numeric, 1) AS "avgDistance",
        COUNT(gr.id)::bigint AS "totalGuesses",
        COUNT(CASE WHEN gr."wrongFloor" = true THEN 1 END)::bigint AS "wrongFloorCount"
      FROM "GameRound" gr
      JOIN "Panorama" p ON p.id = gr."panoramaId"
      WHERE p."isActive" = true
      GROUP BY gr."panoramaId", p.name, p.floor, p.building
      HAVING COUNT(gr.id) >= 3
      ORDER BY AVG(gr.score) ASC
      LIMIT 10`

    // ── Normalise raw query bigints ───────────────────────────────────────
    const registrationsPerDay = registrationsRaw.map(r => ({ date: r.date, count: Number(r.count) }))
    const gamesPerDay = gamesRaw.map(r => ({ date: r.date, count: Number(r.count) }))
    const dauPerDay = dauRaw.map(r => ({ date: r.date, count: Number(r.count) }))
    const coinsPerDay = coinsPerDayRaw.map(r => ({ date: r.date, coins: Number(r.coins), xp: Number(r.xp) }))

    const hardestPanoramas = hardestRaw.map(r => {
      const total = Number(r.totalGuesses)
      const wrong = Number(r.wrongFloorCount)
      return {
        panoramaId: r.panoramaId,
        name: r.name,
        floor: r.floor,
        building: r.building,
        avgScore: r.avgScore,
        avgDistance: r.avgDistance,
        wrongFloorRate: total > 0 ? wrong / total : 0,
        guesses: total,
      }
    })

    const totalPlaytimeMsNum = Number(playtimeAgg._sum.totalPlaytimeMs ?? BigInt(0))

    return NextResponse.json({
      // counters
      totalUsers,
      totalGames,
      totalPanoramas,
      // playtime
      totalPlaytimeMs: totalPlaytimeMsNum,
      avgPlaytimeMsPerPlayer: totalUsers > 0 ? Math.round(totalPlaytimeMsNum / totalUsers) : 0,
      // economy
      totalCoinsInCirculation: economyAgg._sum.coins ?? 0,
      totalGemsInCirculation: economyAgg._sum.gems ?? 0,
      totalCoinsEarnedAllTime: coinsEarnedAgg._sum.coinsEarned ?? 0,
      totalInventoryItems,
      totalAdRewards,
      // quests
      totalQuestCompletions,
      totalQuestClaims,
      // versus
      totalVersusGames: versusGamesAgg._count.id,
      totalVersusWins: versusWinsAgg._sum.versusWins ?? 0,
      // activity
      activeToday,
      activeLast7Days,
      activeLast30Days,
      bannedUsers,
      // rounds
      totalRoundsPlayed: roundsAgg._count.id,
      avgScorePerRound: Math.round(roundsAgg._avg.score ?? 0),
      avgDistancePerRound: Math.round(roundsAgg._avg.distance ?? 0),
      // time-series
      registrationsPerDay,
      gamesPerDay,
      dauPerDay,
      coinsPerDay,
      // locations
      hardestPanoramas,
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
