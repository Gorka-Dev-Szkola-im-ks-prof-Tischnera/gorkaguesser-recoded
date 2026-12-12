import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireAdmin, verifyStepUp } from '@/lib/adminAuth'
import { STEP_UP_PHRASES } from '@/features/admin/stepUpPhrases'
import { invalidateSeasonCache } from '@/lib/season'
import { seasonLabel } from '@/lib/seasonPass'

class SeasonResetConflict extends Error {}

/*
 * End the current season and start the next one. DESTRUCTIVE, admin only,
 * and it needs `confirm: true` plus the step-up (lib/adminAuth.ts verifyStepUp):
 * the admin's own password, or for an account with no password (GorkaAPI only)
 * a GorkaAPI login from the last 10 minutes and the phrase typed out.
 *
 * In one transaction it:
 *   - snapshots the top `snapshotTop` players (default 100, by season score)
 *     into SeasonLeaderboardEntry for the closed season (shown as an archive),
 *   - closes the oldest season that has started and is still open,
 *   - starts the next season: the next pre-seeded one (for example "Plan
 *     lekcji") is pulled forward to now, and only when none is seeded a plain
 *     numbered season is created,
 *   - resets EVERY user's totalScore, gamesPlayed and wins.
 * The account level and experience are lifetime and stay. Claimed battle-pass
 * rewards stay too: each season has its own reward rows, so there is nothing
 * to clear. Pass points (User.seasonXp) go back to zero lazily, the first time
 * lib/season.ts sees the new season live. Coins, gems, inventory and equipped
 * cosmetics are kept.
 *
 * The date alone moves the name, the pass and the shop to a new season, but
 * nothing archives this leaderboard on its own: on the day a season changes
 * (the first day of "Plan lekcji", for example) an admin runs this from the Sezon tab
 * (features/admin/SeasonTab.tsx), which sends { confirm: true, password } or
 * { confirm: true, phrase }.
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
    password: z.string().optional(),
    phrase: z.string().max(100).optional(),
  })
  let body: z.infer<typeof bodySchema>
  try {
    body = bodySchema.parse(await request.json())
  } catch {
    return NextResponse.json({ error: 'confirm: true i password (albo phrase) wymagane w body' }, { status: 400 })
  }

  const refused = await verifyStepUp(session, body, STEP_UP_PHRASES.seasonReset)
  if (refused) return refused
  const snapshotTop = body.snapshotTop ?? 100

  try {
    const now = new Date()
    // The season whose scores are being closed: the oldest one that has
    // started and is still open. A pre-seeded future season is never it.
    const closing = await prisma.season.findFirst({
      where: { endedAt: null, startsAt: { lte: now } },
      orderBy: [{ startsAt: 'asc' }, { number: 'asc' }],
    })
    if (!closing) {
      return NextResponse.json({ error: 'Nie ma trwającego sezonu do zamknięcia.' }, { status: 409 })
    }

    // Get top users for snapshot. Only players who actually played the season
    // being closed, so the archived board matches the live one it replaces
    // rather than trailing off into accounts that never opened the game.
    const topUsers = await prisma.user.findMany({
      where: { gamesPlayed: { gt: 0 } },
      orderBy: [{ totalScore: 'desc' }, { level: 'desc' }, { id: 'asc' }],
      take: snapshotTop,
      select: { id: true, username: true, displayName: true, avatarUrl: true, level: true, totalScore: true, gamesPlayed: true, wins: true },
    })

    const result = await prisma.$transaction(async (tx) => {
      // Conditional close: a second reset racing this one matches no row.
      const closed = await tx.season.updateMany({ where: { id: closing.id, endedAt: null }, data: { endedAt: now } })
      if (closed.count !== 1) throw new SeasonResetConflict()

      await tx.seasonLeaderboardEntry.createMany({
        data: topUsers.map((u, i) => ({
          seasonId: closing.id,
          userId: u.id,
          username: u.username,
          // The archived board shows this name; without it every row fell
          // back to the bare username (app/api/leaderboard/route.ts).
          displayName: u.displayName,
          avatarUrl: u.avatarUrl,
          level: u.level,
          totalScore: u.totalScore,
          gamesPlayed: u.gamesPlayed,
          wins: u.wins,
          rank: i + 1,
        })),
      })

      // Next season: one that already started (the date moved on before the
      // reset), else the next pre-seeded one pulled forward to now, else a new
      // numbered one.
      const open = await tx.season.findFirst({
        where: { endedAt: null, id: { not: closing.id } },
        orderBy: [{ startsAt: 'asc' }, { number: 'asc' }],
      })
      let next
      if (open && open.startsAt <= now) {
        next = open
      } else if (open) {
        next = await tx.season.update({ where: { id: open.id }, data: { startsAt: now, startedAt: now } })
      } else {
        const max = await tx.season.aggregate({ _max: { number: true } })
        const number = (max._max.number ?? closing.number) + 1
        next = await tx.season.create({
          data: { number, key: `sezon-${number}`, name: String(number), startsAt: now, startedAt: now },
        })
      }

      // Season stats only; level, experience, currency, items and claims stay.
      await tx.user.updateMany({ data: { totalScore: 0, gamesPlayed: 0, wins: 0 } })
      return next
    }, { timeout: 30_000 })

    invalidateSeasonCache()
    return NextResponse.json({
      success: true,
      closedSeason: closing.number,
      newSeason: result.number,
      closedKey: closing.key,
      newKey: result.key,
      closedName: seasonLabel(closing.name || String(closing.number)),
      newName: seasonLabel(result.name || String(result.number)),
      snapshotCount: topUsers.length,
    })
  } catch (err) {
    if (err instanceof SeasonResetConflict) {
      return NextResponse.json({ error: 'Ten sezon został już zamknięty. Odśwież stronę.' }, { status: 409 })
    }
    console.error('[season reset]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
