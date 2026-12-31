import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/adminAuth'
import { periodBoard, seasonPeriod } from '@/lib/periodStats'
import { zipSync, strToU8 } from 'fflate'

/** A file of the zip: JSON that a person can read too. */
const json = (value: unknown) => strToU8(JSON.stringify(value, null, 2))

/*
 * Admin download: a zip with every player's numbers and currency
 * (players.json, including emails, so treat the file as personal data), the
 * archived boards of finished seasons and the board of the running one.
 * Read-only; meant to be taken before /api/admin/season-reset, or before the
 * day a new season puts every level back to 1 (lib/seasonRoll.ts).
 *
 * totalScore, gamesPlayed and wins in players.json are all-time; what somebody
 * has done in the running season is next to them as seasonPoints, seasonGames
 * and seasonWins. In the files of a season those three names mean that season.
 */
export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const now = new Date()
    // The live season by date; a pre-seeded future one has not started.
    const running = await prisma.season.findFirst({
      where: { endedAt: null, startsAt: { lte: now } },
      orderBy: [{ startsAt: 'desc' }, { number: 'desc' }],
    })
    const period = running ? seasonPeriod(running.key) : ''

    const [users, finished] = await Promise.all([
      prisma.user.findMany({
        orderBy: [{ level: 'desc' }, { totalScore: 'desc' }],
        select: {
          id: true,
          username: true,
          displayName: true,
          email: true,
          level: true,
          experience: true,
          totalScore: true,
          gamesPlayed: true,
          wins: true,
          versusWins: true,
          versusWinStreak: true,
          versusBestStreak: true,
          trophies: true,
          trophyTier: true,
          coins: true,
          gems: true,
          createdAt: true,
          seasonKey: true,
          seasonXp: true,
          periodStats: { where: { period }, select: { points: true, games: true, wins: true } },
        },
      }),
      prisma.season.findMany({
        where: { endedAt: { not: null } },
        include: { entries: { orderBy: { rank: 'asc' } } },
        orderBy: { number: 'asc' },
      }),
    ])

    const files: Record<string, Uint8Array> = {
      'players.json': json({
        exportedAt: now.toISOString(),
        totalPlayers: users.length,
        players: users.map(({ periodStats: [season], ...user }) => ({
          ...user,
          // No key means the running season (lib/season.ts); on its own the file could not say so.
          seasonKey: user.seasonKey ?? (running?.levelResetAt || running?.rolledAt ? running.key : null),
          seasonPoints: season?.points ?? 0,
          seasonGames: season?.games ?? 0,
          seasonWins: season?.wins ?? 0,
        })),
      }),
    }

    for (const { entries, id, number, key, name, startedAt, endedAt } of finished) {
      files[`sezony/sezon-${number}.json`] = json({
        season: { id, number, key, name, startedAt, endedAt },
        totalEntries: entries.length,
        entries,
      })
    }

    if (running) {
      const board = await periodBoard(seasonPeriod(running.key), {
        sort: 'points', page: 1, pageSize: Math.max(1, users.length), callerId: null,
      })
      const { id, number, key, name, startedAt } = running
      files[`sezony/sezon-${number}-aktywny.json`] = json({
        season: { id, number, key, name, startedAt, status: 'active' },
        totalEntries: board.total,
        entries: board.rows.map((row) => ({
          id: row.id,
          username: row.username,
          displayName: row.displayName,
          avatarUrl: row.avatarUrl,
          level: row.level,
          totalScore: row.points,
          gamesPlayed: row.games,
          wins: row.wins,
          rank: row.rank,
        })),
      })
    }

    const day = now.toISOString().slice(0, 10)
    files['README.txt'] = strToU8(
      [
        `Kopia zapasowa GórkaGuesser · ${day}`,
        '',
        'Zawartość archiwum:',
        '  players.json              - dane wszystkich graczy (do importu)',
        '  sezony/sezon-N.json       - ostateczny ranking zakończonego sezonu N',
        '  sezony/sezon-N-aktywny.json - aktualny ranking trwającego sezonu N',
        '',
        'W players.json totalScore, gamesPlayed i wins są z całej gry, a seasonPoints,',
        'seasonGames i seasonWins z trwającego sezonu. W plikach sezonów te same trzy',
        'nazwy oznaczają tylko tamten sezon.',
        '',
        'Import (Panel admina → Sezon → Importuj graczy → wybierz players.json) przywraca',
        'poziom, XP i statystyki z dnia kopii. Po starcie nowego sezonu cofnąłby więc też',
        'reset poziomów.',
      ].join('\n'),
    )

    return new NextResponse(zipSync(files, { level: 6 }), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="gorkaguesser-backup-${day}.zip"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (err) {
    console.error('[season-export]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
