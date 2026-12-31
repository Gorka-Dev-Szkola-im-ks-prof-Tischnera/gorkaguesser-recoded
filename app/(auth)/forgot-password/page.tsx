import { sitePageMetadata } from '@/components/site/metadata'
import { Entry } from '../_components/Entry'
import { loadEntry, type Query } from '../_lib/entryProps'

/* A step on the way, not a page to find: a full card so a pasted link unfurls, but never a search result. */
export const metadata = sitePageMetadata({
  title: 'Nie pamiętam hasła',
  description: 'Ustaw nowe hasło do konta GórkaGuesser z hasłem. Link do zmiany przyjdzie na Twój e-mail.',
  path: '/forgot-password',
  noindex: true,
})

export const dynamic = 'force-dynamic'

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<Query> }) {
  return <Entry {...await loadEntry(await searchParams)} />
}
