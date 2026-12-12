import { auth } from '@/lib/auth'
import { sitePageMetadata } from '@/components/site/metadata'
import LeaderboardBoard from './LeaderboardBoard'
import { getLiveLeaderboard, LEADERBOARD_PAGE_SIZE, type LeaderboardPayload } from './leaderboardData'

export const metadata = sitePageMetadata({
  title: 'Ranking',
  description: `Najlepsi gracze GórkaGuessera w tym sezonie: top ${LEADERBOARD_PAGE_SIZE} według poziomu, z wynikami, liczbą gier i profilami graczy.`,
  path: '/leaderboard',
})

/**
 * /leaderboard, public.
 *
 * The first page of the default board is queried here, on the server, and
 * handed to the client board as its starting state. So the HTML a crawler or
 * a slow phone receives already lists the top 20 with links to their
 * profiles; the client only takes over for sorting, paging and past seasons.
 *
 * A database hiccup must not take the page down: the board renders its
 * "did not load" state with a retry button instead.
 */
export default async function LeaderboardPage() {
  const session = await auth()
  const parsedId = session?.user?.id ? parseInt(session.user.id) : NaN
  const callerId = Number.isNaN(parsedId) ? null : parsedId

  let initialData: LeaderboardPayload | null = null
  try {
    initialData = await getLiveLeaderboard({ sort: 'level', page: 1, callerId })
  } catch {
    initialData = null
  }

  return <LeaderboardBoard initialData={initialData} signedIn={callerId !== null} />
}
