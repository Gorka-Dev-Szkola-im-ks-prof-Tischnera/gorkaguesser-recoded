import { sitePageMetadata } from '@/components/site/metadata'
import { Entry } from '../_components/Entry'
import { loadEntry, type Query } from '../_lib/entryProps'

export const metadata = sitePageMetadata({
  title: 'Zaloguj się',
  description: 'Zaloguj się do GórkaGuessera szkolnym kontem GorkaAPI albo starym kontem z hasłem.',
  path: '/login',
})

/** Per request: whether the school login exists is a question about this server's environment, which a build never sees. */
export const dynamic = 'force-dynamic'

export default async function LoginPage({ searchParams }: { searchParams: Promise<Query> }) {
  return <Entry {...await loadEntry(await searchParams)} />
}
