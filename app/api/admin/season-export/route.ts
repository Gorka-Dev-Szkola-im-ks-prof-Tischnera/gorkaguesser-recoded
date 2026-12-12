import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/adminAuth'
import { zipSync, strToU8 } from 'fflate'

/*
 * Admin download: a zip with every player's current stats and currency
 * (players.json, including emails, so treat the file as personal data) and
 * the archived leaderboards of finished seasons. Read-only; meant to be taken
 * right before /api/admin/season-reset wipes the season stats.
 */
export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const [players, seasons, currentSeason] = await Promise.all([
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
        },
      }),
      prisma.season.findMany({
        where: { endedAt: { not: null } },
        include: {
          entries: {
            orderBy: { rank: 'asc' },
          },
        },
        orderBy: { number: 'asc' },
      }),
      // The live season by date; a pre-seeded future one has not started.
      prisma.season.findFirst({
        where: { endedAt: null, startsAt: { lte: new Date() } },
        orderBy: [{ startsAt: 'desc' }, { number: 'desc' }],
      }),
    ])

    const now = new Date()
    const dateStr = now.toISOString().slice(0, 10)

    const files: Record<string, Uint8Array> = {}

    files['players.json'] = strToU8(
      JSON.stringify(
        {
          exportedAt: now.toISOString(),
          totalPlayers: players.length,
          players,
        },
        null,
        2,
      ),
    )

    for (const season of seasons) {
      files[`sezony/sezon-${season.number}.json`] = strToU8(
        JSON.stringify(
          {
            season: {
              id: season.id,
              number: season.number,
              startedAt: season.startedAt,
              endedAt: season.endedAt,
            },
            totalEntries: season.entries.length,
            entries: season.entries,
          },
          null,
          2,
        ),
      )
    }

    if (currentSeason) {
      const liveTop = await prisma.user.findMany({
        orderBy: [{ level: 'desc' }, { totalScore: 'desc' }],
        take: 500,
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
          level: true,
          totalScore: true,
          gamesPlayed: true,
          wins: true,
        },
      })
      files[`sezony/sezon-${currentSeason.number}-aktywny.json`] = strToU8(
        JSON.stringify(
          {
            season: {
              id: currentSeason.id,
              number: currentSeason.number,
              startedAt: currentSeason.startedAt,
              status: 'active',
            },
            totalEntries: liveTop.length,
            entries: liveTop.map((u: typeof liveTop[number], i: number) => ({ ...u, rank: i + 1 })),
          },
          null,
          2,
        ),
      )
    }

    files['README.txt'] = strToU8(
      [
        `Kopia zapasowa GórkaGuesser · ${dateStr}`,
        '',
        'Zawartość archiwum:',
        '  players.json              - dane wszystkich graczy (do importu)',
        '  sezony/sezon-N.json       - historia zakończonego sezonu N',
        '  sezony/sezon-N-aktywny.json - aktualny ranking sezonu N',
        '',
        'Aby przywrócić statystyki graczy po resecie:',
        '  Panel admina → Sezon → Importuj graczy → wybierz players.json',
      ].join('\n'),
    )

    const zipped = zipSync(files, { level: 6 })

    return new NextResponse(zipped, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="gorkaguesser-backup-${dateStr}.zip"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (err) {
    console.error('[season-export]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
