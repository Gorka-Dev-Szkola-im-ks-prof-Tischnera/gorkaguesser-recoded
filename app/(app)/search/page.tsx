import { redirect } from 'next/navigation'
import { sitePageMetadata } from '@/components/site/metadata'
import { PublicSearch } from '@/features/people/PublicSearch'
import { auth } from '@/lib/auth'
import { withCosmetics } from '@/lib/cosmetics'
import { normalisePlayerQuery, playerSearchWhere } from '@/lib/playerSearch'
import { prisma } from '@/lib/prisma'

/* Every `?q=` list points back at the bare page: the queries are endless and none of them is worth indexing on its own. */
export const metadata = sitePageMetadata({
  title: 'Szukaj graczy',
  description: 'Znajdź gracza GórkaGuesser po nicku albo nazwie i zobacz jego profil, poziom i wyniki.',
  path: '/search',
})

/** /search[?q=]: open to everybody. A player has the same search with invitations in /znajomi, so they go there. */
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams
  const asked = (Array.isArray(q) ? q[0] : q)?.trim() ?? ''
  if (await auth()) redirect(`/znajomi?tab=szukaj${asked ? `&q=${encodeURIComponent(asked)}` : ''}`)

  const wanted = normalisePlayerQuery(asked)
  const people = wanted
    ? await withCosmetics(await prisma.user.findMany({
        where: playerSearchWhere(wanted),
        select: { id: true, username: true, displayName: true, avatarUrl: true, level: true, totalScore: true, gamesPlayed: true, isAdmin: true, isModerator: true },
        take: 20,
        orderBy: { username: 'asc' },
      }))
    : []
  return <PublicSearch asked={asked} people={people} />
}
