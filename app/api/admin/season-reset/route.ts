import { NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { requireAdmin, allowStepUpAttempt } from '@/lib/adminAuth'

/*
 * End the current season and start the next one. DESTRUCTIVE, admin only,
 * and it needs `confirm: true` plus the admin's own password (step-up).
 *
 * In one transaction it:
 *   - snapshots the top `snapshotTop` players (default 100) into
 *     SeasonLeaderboardEntry for the closed season (shown as an archive),
 *   - closes the current Season row and opens season N+1,
 *   - resets EVERY user's level, experience, totalScore, gamesPlayed and wins,
 *   - deletes ALL ClaimedReward rows, so the battle pass can be earned again.
 * Coins, gems, inventory and equipped cosmetics are kept.
 *
 * Take a backup first: /api/admin/season-export downloads a zip of every
 * player's stats and the past season boards, and nothing here can be undone.
 */
export async function POST(request: Request) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const bodySchema = z.object({
    snapshotTop: z.number().int().min(10).max(500).optional(),
    confirm: z.literal(true),
    password: z.string().min(1),
  })
  let body: z.infer<typeof bodySchema>
  try {
    body = bodySchema.parse(await request.json())
  } catch {
    return NextResponse.json({ error: 'confirm: true i password wymagane w body' }, { status: 400 })
  }

  if (!allowStepUpAttempt(session)) {
    return NextResponse.json({ error: 'Za dużo prób. Spróbuj później.' }, { status: 429 })
  }

  const adminUser = await prisma.user.findUnique({
    where: { id: parseInt(session.user.id) },
    select: { passwordHash: true },
  })
  if (!adminUser || !(await bcrypt.compare(body.password, adminUser.passwordHash))) {
    return NextResponse.json({ error: 'Nieprawidłowe hasło' }, { status: 403 })
  }
  const snapshotTop = body.snapshotTop ?? 100

  try {
    // Find or bootstrap current season
    let currentSeason = await prisma.season.findFirst({ where: { endedAt: null } })
    if (!currentSeason) {
      currentSeason = await prisma.season.create({ data: { number: 1 } })
    }

    // Get top users for snapshot. Only players who actually played the season
    // being closed, so the archived board matches the live one it replaces
    // rather than trailing off into accounts that never opened the game.
    const topUsers = await prisma.user.findMany({
      where: { gamesPlayed: { gt: 0 } },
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

      // DANGER: clears all claimed rewards for all users so they can be re-earned next season.
      // Requires confirm:true in request body to prevent accidental calls.
      prisma.claimedReward.deleteMany({}),
    ])

    return NextResponse.json({
      success: true,
      closedSeason: currentSeason.number,
      newSeason: nextNumber,
      snapshotCount: topUsers.length,
    })
  } catch (err) {
    console.error('[season reset]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
