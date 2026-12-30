import { sitePageMetadata } from '@/components/site/metadata'
import { readQuery, toAddress, type RankQuery } from '@/features/people/ranking/boards'
import { Ranking } from '@/features/people/ranking/Ranking'
import type { MonthInfo } from '@/lib/apiTypes'
import { auth } from '@/lib/auth'
import { monthInfo, monthName } from '@/lib/monthly'
import { prisma } from '@/lib/prisma'
import { currentSeason } from '@/lib/season'
import { seasonLabel } from '@/lib/seasonPass'
import {
  getLiveLeaderboard,
  getMonthLeaderboard,
  getSeasonLeaderboard,
  isLeaderboardSort,
  isMonthSort,
  LEADERBOARD_PAGE_SIZE,
  type LeaderboardPayload,
} from './leaderboardData'

export const metadata = sitePageMetadata({
  title: 'Ranking',
  description: `Najlepsi gracze GórkaGuessera w tym sezonie i w tym miesiącu: top ${LEADERBOARD_PAGE_SIZE} z wynikami, liczbą gier i profilami graczy.`,
  path: '/leaderboard',
})

function load({ kind, season, sort, page }: RankQuery, callerId: number | null): Promise<LeaderboardPayload | null> {
  if (kind === 'month') return getMonthLeaderboard({ sort: isMonthSort(sort) ? sort : 'points', page, callerId })
  const by = isLeaderboardSort(sort) ? sort : 'level'
  return kind === 'past' && season ? getSeasonLeaderboard({ seasonId: season, sort: by, page, callerId }) : getLiveLeaderboard({ sort: by, page, callerId })
}

/** The running season and every one with an archive, newest first. */
async function loadSeasons() {
  const live = await currentSeason()
  const rows = await prisma.season.findMany({ where: { OR: [{ key: live.key }, { endedAt: { not: null } }] }, orderBy: { startsAt: 'desc' } })
  return rows.map((s) => ({
    id: s.id,
    name: s.name || String(s.number),
    label: seasonLabel(s.name || String(s.number)),
    startsAt: s.startsAt.toISOString(),
    endsAt: (s.endedAt ?? s.endsAt)?.toISOString() ?? null,
    live: s.key === live.key,
  }))
}

/**
 * /leaderboard, public.
 *
 * The board the address asks for is queried here and handed to the screen as its first state, so the HTML that a crawler or a slow phone gets
 * already lists the players with links to their profiles; the screen fetches only what is picked later (/api/leaderboard, the same queries).
 * A database hiccup must not take the page down: the screen says that the ranking did not load and offers to try again.
 */
export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const asked = new URLSearchParams()
  for (const [key, value] of Object.entries(await searchParams)) if (typeof value === 'string') asked.set(key, value)
  const query = readQuery(asked)
  const session = await auth()
  const id = Number(session?.user?.id)
  const now = new Date()
  const key = now.toISOString().slice(0, 7)
  const plain: MonthInfo = { key, name: monthName(key), year: now.getUTCFullYear(), endsAt: now.toISOString(), daysLeft: 0, prize: false, last: null }

  const [data, month, seasons] = await Promise.all([
    load(query, Number.isInteger(id) && id > 0 ? id : null).catch(() => null),
    monthInfo(now).catch(() => plain),
    loadSeasons().catch(() => []),
  ])
  return <Ranking first={{ at: toAddress(query), data }} month={month} seasons={seasons} />
}
