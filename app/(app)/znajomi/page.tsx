import { sitePageMetadata } from '@/components/site/metadata'
import FriendsHub from './FriendsHub'
import { parseFriendTab } from './tabs'

export const metadata = sitePageMetadata({
  title: 'Znajomi',
  description: 'Twoi znajomi w GórkaGuesser: kto jest online, zaproszenia, szukanie graczy i link do zaproszenia.',
  path: '/znajomi',
  noindex: true,
})

/** /znajomi[?tab=zaproszenia|szukaj|sugestie|zapros]: the friends hub. Signed in only (proxy.ts). */
export default async function FriendsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const { tab } = await searchParams
  return <FriendsHub initialTab={parseFriendTab(tab)} />
}
