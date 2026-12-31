import { sitePageMetadata } from '@/components/site/metadata'
import { SeasonsScreen } from '@/features/pass/SeasonsScreen'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { seasonCards } from '@/lib/seasonHistory'

export const metadata = sitePageMetadata({
  title: 'Sezony',
  description: 'Co zeruje się na koniec sezonu w GórkaGuesserze, a co zostaje na zawsze. Poziomy, karnet, ranking i rzeczy z każdego sezonu.',
  path: '/sezony',
})

/** Open to everybody: a guest sees the seasons and the rules, a player their own numbers in each. */
export default async function SeasonsPage() {
  const session = await auth()
  const userId = session ? parseInt(session.user.id) : null
  const [seasons, things] = await Promise.all([seasonCards(userId), userId === null ? 0 : prisma.userInventory.count({ where: { userId } })])
  return <SeasonsScreen seasons={seasons} things={things} />
}
