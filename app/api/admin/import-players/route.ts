import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/adminAuth'
import { currentSeason } from '@/lib/season'
import { seasonPeriod } from '@/lib/periodStats'
import { z } from 'zod'

const PlayerSchema = z.object({
  id: z.number().int().optional(),
  username: z.string().min(1),
  // null in a backup of an account without an address. Never written back, so it must not stop the import either.
  email: z.string().email().nullish(),
  level: z.number().int().min(1).default(1),
  experience: z.number().int().min(0).default(0),
  totalScore: z.number().int().min(0).default(0),
  gamesPlayed: z.number().int().min(0).default(0),
  wins: z.number().int().min(0).default(0),
  versusWins: z.number().int().min(0).optional(),
  versusWinStreak: z.number().int().min(0).optional(),
  versusBestStreak: z.number().int().min(0).optional(),
  trophies: z.number().int().min(0).optional(),
  trophyTier: z.string().optional(),
  coins: z.number().int().min(0).optional(),
  gems: z.number().int().min(0).optional(),
  seasonKey: z.string().nullish(),
  seasonXp: z.number().int().min(0).optional(),
  seasonPoints: z.number().int().min(0).optional(),
  seasonGames: z.number().int().min(0).optional(),
  seasonWins: z.number().int().min(0).optional(),
})

const ImportBodySchema = z.object({
  players: z.array(PlayerSchema).min(1),
  restoreCoins: z.boolean().optional().default(false),
  restoreGems: z.boolean().optional().default(false),
})

export async function POST(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  let body: z.infer<typeof ImportBodySchema>
  try {
    const raw = await request.json()
    body = ImportBodySchema.parse(raw)
  } catch {
    return NextResponse.json({ error: 'Nieprawidłowy format danych' }, { status: 400 })
  }

  const { players, restoreCoins, restoreGems } = body
  const season = await currentSeason()
  const period = seasonPeriod(season.key)

  let updated = 0
  let skipped = 0
  let otherSeason = 0
  const errors: string[] = []

  for (const p of players) {
    try {
      const where = p.username ? { username: p.username } : undefined
      if (!where) { skipped++; continue }

      const existing = await prisma.user.findUnique({ where, select: { id: true } })
      if (!existing) { skipped++; continue }

      const data: Record<string, number | string> = {
        totalScore: p.totalScore,
        gamesPlayed: p.gamesPlayed,
        wins: p.wins,
      }

      // A season starts the levels from zero, so a copy from the one before, or one that does not say, must not bring the old ones back.
      const sameSeason = p.seasonKey === season.key && !season.unrolled
      if (sameSeason) {
        data.level = p.level
        data.experience = p.experience
        if (p.seasonXp !== undefined) {
          data.seasonXp = p.seasonXp
          data.seasonKey = season.key
        }
      }

      if (p.versusWins !== undefined) data.versusWins = p.versusWins
      if (p.versusWinStreak !== undefined) data.versusWinStreak = p.versusWinStreak
      if (p.versusBestStreak !== undefined) data.versusBestStreak = p.versusBestStreak
      if (p.trophies !== undefined) data.trophies = p.trophies
      if (p.trophyTier !== undefined) data.trophyTier = p.trophyTier
      if (restoreCoins && p.coins !== undefined) data.coins = p.coins
      if (restoreGems && p.gems !== undefined) data.gems = p.gems

      const board = sameSeason && p.seasonPoints !== undefined && p.seasonGames !== undefined
        ? { points: p.seasonPoints, games: p.seasonGames, wins: p.seasonWins ?? 0 }
        : null
      await prisma.$transaction([
        prisma.user.update({ where, data }),
        // The part from ads can never be more than the whole balance (lib/spend.ts).
        prisma.$executeRaw`UPDATE "User" SET "adCoins" = LEAST("adCoins", coins), "adGems" = LEAST("adGems", gems) WHERE id = ${existing.id}`,
        ...(board
          ? [prisma.playerPeriodStat.upsert({
              where: { userId_period: { userId: existing.id, period } },
              create: { userId: existing.id, period, ...board },
              update: board,
            })]
          : []),
      ])
      if (!sameSeason) otherSeason++
      updated++
    } catch (err) {
      errors.push(`${p.username}: ${err instanceof Error ? err.message : 'błąd'}`)
    }
  }

  return NextResponse.json({
    success: true,
    updated,
    skipped,
    otherSeason,
    errors: errors.slice(0, 20),
    total: players.length,
  })
}
