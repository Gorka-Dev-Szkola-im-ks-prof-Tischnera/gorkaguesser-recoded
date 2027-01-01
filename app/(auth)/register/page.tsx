import { sitePageMetadata } from '@/components/site/metadata'
import { Entry } from '../_components/Entry'
import { loadEntry, type Query } from '../_lib/entryProps'

export const metadata = sitePageMetadata({
  title: 'Załóż konto',
  description: 'Załóż konto w GórkaGuesserze w minutę, mailem albo szkolnym kontem: ranking, XP, monety, karnet sezonowy i versus z ekipą.',
  path: '/register',
})

/** Per request: which ways to sign up exist is a question about this server's environment, and `?ref=` is looked up in the database. */
export const dynamic = 'force-dynamic'

export default async function RegisterPage({ searchParams }: { searchParams: Promise<Query> }) {
  return <Entry {...await loadEntry(await searchParams)} />
}
