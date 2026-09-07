import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getSelectedField } from '@/lib/prismaSelect'

export const dynamic = 'force-dynamic'

const VALID_SORTS = ['level', 'totalScore', 'coins', 'gamesPlayed'] as const
type SortField = (typeof VALID_SORTS)[number]

const SORT_LABELS: Record<SortField, string> = {
  level: 'Poziom',
  totalScore: 'Wynik',
  coins: 'Monety',
  gamesPlayed: 'Gry',
}

/**
 * Who is on the live board at all.
 *
 * A season reset puts every account back to level 1 with no games and no score,
 * so an account whose owner last played two seasons ago is indistinguishable
 * from one that registered this morning: both sit at the reset values and both
 * used to fill page after page of the ranking. Playing one game is what puts a
 * player in this season's ranking, which is also the rule the bot's ELO ladder
 * already applies to `botMatchesPlayed` for the same reason.
 *
 * Coins survive a reset, so the coins sort would otherwise be the one place
 * those accounts still outranked everybody. The filter is on the board, not on
 * the sort, so every column shows the same set of players.
 */
const RANKED = { isBanned: false, gamesPlayed: { gt: 0 } } as const

export async function GET(request: Request) {
  const session = await auth()
  const { searchParams } = new URL(request.url)
  const sort = (searchParams.get('sort') ?? 'level') as SortField
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1'))
  const limit = 20
  const seasonParam = searchParams.get('season')

  if (!VALID_SORTS.includes(sort)) {
    return NextResponse.json({ error: 'Invalid sort' }, { status: 400 })
  }

  try {
    // ── Historical season view ────────────────────────────────────
    if (seasonParam && seasonParam !== 'current') {
      const seasonId = parseInt(seasonParam)
      if (isNaN(seasonId)) return NextResponse.json({ error: 'Invalid season' }, { status: 400 })

      const season = await prisma.season.findUnique({ where: { id: seasonId } })
      if (!season || season.endedAt === null) {
        return NextResponse.json({ error: 'Season not found' }, { status: 404 })
      }

      const [total, entries] = await Promise.all([
        prisma.seasonLeaderboardEntry.count({ where: { seasonId } }),
        prisma.seasonLeaderboardEntry.findMany({
          where: { seasonId },
          orderBy: { rank: 'asc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
      ])

      return NextResponse.json({
        users: entries.map((e) => ({
          id: e.userId,
          username: e.username,
          displayName: e.displayName || e.username,
          avatarUrl: e.avatarUrl,
          frameEffect: null,
          level: e.level,
          totalScore: e.totalScore,
          coins: 0,
          gamesPlayed: e.gamesPlayed,
          wins: e.wins,
          rank: e.rank,
          isAdmin: false,
          isModerator: false,
        })),
        total,
        page,
        pages: Math.ceil(total / limit),
        sort: 'level' as SortField,
        sortLabel: 'Poziom',
        callerRank: null,
        callerEntry: null,
        season: { id: season.id, number: season.number, startedAt: season.startedAt, endedAt: season.endedAt },
      })
    }

    // ── Live leaderboard ──────────────────────────────────────────
    const callerId = session ? parseInt(session.user.id) : null

    // Fetch caller's sort value in parallel with main queries to avoid a nested await
    const [total, users, callerUser] = await Promise.all([
      prisma.user.count({ where: RANKED }),
      prisma.user.findMany({
        where: RANKED,
        orderBy: { [sort]: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
          level: true,
          totalScore: true,
          coins: true,
          gamesPlayed: true,
          isAdmin: true,
          isModerator: true,
          equippedFrameId: true,
          equippedThemeId: true,
          equippedFontId: true,
          equippedTitleId: true,
        },
      }),
      callerId
        ? prisma.user.findUnique({
            where: { id: callerId },
            select: { [sort]: true, gamesPlayed: true },
          })
        : Promise.resolve(null),
    ])

    // Caller rank. Counted among the same players the board lists, and left
    // null for a caller who has not played this season: they are not on the
    // board, so there is no position of theirs to report.
    let callerRank: number | null = null
    let callerEntry: (typeof users)[0] | null = null
    if (callerId && callerUser && (getSelectedField<number>(callerUser, 'gamesPlayed') ?? 0) > 0) {
      const allAbove = await prisma.user.count({
        where: { ...RANKED, [sort]: { gt: getSelectedField<number>(callerUser, sort) } },
      })
      callerRank = allAbove + 1
      callerEntry = users.find((u) => u.id === callerId) ?? null
    }

    // Frame + theme + font item names
    const cosmId = [...new Set([
      ...users.map((u) => u.equippedFrameId),
      ...users.map((u) => u.equippedThemeId),
      ...users.map((u) => u.equippedFontId),
      ...users.map((u) => u.equippedTitleId),
    ].filter(Boolean) as number[])]
    const cosmItems = cosmId.length
      ? await prisma.shopItem.findMany({ where: { id: { in: cosmId } }, select: { id: true, name: true, icon: true, imageUrl: true, frameEffect: true, titleEffect: true } })
      : []
    const cosmMap = new Map(cosmItems.map((c) => [c.id, c]))

    return NextResponse.json({
      users: users.map((u, i) => ({
        ...u,
        displayName: u.displayName || u.username,
        rank: (page - 1) * limit + i + 1,
        frameEffect: u.equippedFrameId ? cosmMap.get(u.equippedFrameId)?.frameEffect ?? null : null,
        themeName: u.equippedThemeId ? cosmMap.get(u.equippedThemeId)?.name ?? null : null,
        fontName: u.equippedFontId ? cosmMap.get(u.equippedFontId)?.name ?? null : null,
        titleName: u.equippedTitleId ? cosmMap.get(u.equippedTitleId)?.name ?? null : null,
        titleIcon: u.equippedTitleId ? cosmMap.get(u.equippedTitleId)?.icon ?? null : null,
        titleEffect: u.equippedTitleId ? cosmMap.get(u.equippedTitleId)?.titleEffect ?? null : null,
      })),
      total,
      page,
      pages: Math.ceil(total / limit),
      sort,
      sortLabel: SORT_LABELS[sort],
      callerRank,
      callerEntry,
      season: null,
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
