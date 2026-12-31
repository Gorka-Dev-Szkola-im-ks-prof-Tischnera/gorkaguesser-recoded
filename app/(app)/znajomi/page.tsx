import { sitePageMetadata } from '@/components/site/metadata'
import { FriendsScreen } from '@/features/people/friends/FriendsScreen'

export const metadata = sitePageMetadata({
  title: 'Znajomi',
  description: 'Twoi znajomi w GórkaGuesser: kto jest online, zaproszenia, szukanie graczy i link do zaproszenia.',
  path: '/znajomi',
  noindex: true,
})

/** /znajomi[?tab=zaproszenia|szukaj|zapros][&q=]: the crew. Signed in only (proxy.ts). */
export default function FriendsPage() {
  return <FriendsScreen />
}
