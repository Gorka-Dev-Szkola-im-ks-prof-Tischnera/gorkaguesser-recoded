import { sitePageMetadata } from '@/components/site/metadata'
import { NewPassword } from '../_components/NewPassword'
import { one, type Query } from '../_lib/entryProps'
import { drawPlaces } from '../_lib/quiz'

/* Reached only from a reset e-mail, with a one-time token in the query. The
   canonical drops the token, and the page is never indexed. */
export const metadata = sitePageMetadata({
  title: 'Nowe hasło',
  description: 'Ustaw nowe hasło do konta GórkaGuesser.',
  path: '/reset-password',
  noindex: true,
})

export const dynamic = 'force-dynamic'

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<Query> }) {
  const [query, [place]] = await Promise.all([searchParams, drawPlaces(1)])
  return <NewPassword token={one(query.token)} place={place ?? null} />
}
