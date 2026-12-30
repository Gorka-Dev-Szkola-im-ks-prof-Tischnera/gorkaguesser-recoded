import type { Metadata } from 'next'
import { sitePageMetadata } from '@/components/site/metadata'
import { Entry } from '../../../_components/Entry'
import { loadEntry, type Query } from '../../../_lib/entryProps'

interface Props {
  params: Promise<{ code: string }>
  searchParams: Promise<Query>
}

/** One page for every player, so noindex: /register is the one worth finding. The card still points here, so a pasted invite looks like one. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params
  return sitePageMetadata({
    title: 'Zaproszenie do gry',
    description: 'Ktoś zaprasza Cię do GórkaGuessera. Załóż konto szkolnym mailem i odbierzcie nagrody.',
    path: `/register/referral/${encodeURIComponent(code)}`,
    noindex: true,
  })
}

export const dynamic = 'force-dynamic'

/** The link players share: "Pierwszy raz" with the name of whoever sent it. `/register?ref=<code>` is the same page. */
export default async function InvitePage({ params, searchParams }: Props) {
  const { code } = await params
  return <Entry {...await loadEntry(await searchParams, code)} />
}
