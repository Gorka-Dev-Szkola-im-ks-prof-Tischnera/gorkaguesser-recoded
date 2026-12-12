import type { Metadata } from 'next'
import { sitePageMetadata } from '@/components/site/metadata'
import { RegisterIntro } from '../../RegisterIntro'
import { loadRegisterProps } from '../../registerProps'

/* One page per player, so noindex: the plain /register is the one worth
   indexing. The card still points at this link, so a pasted invite unfurls
   as itself. */
export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params
  return sitePageMetadata({
    title: 'Zaproszenie do gry',
    description: 'Ktoś zaprasza Cię do Górka Guesser. Załóż konto szkolnym mailem i odbierzcie nagrody.',
    path: `/register/referral/${encodeURIComponent(code)}`,
    noindex: true,
  })
}

export const dynamic = 'force-dynamic'

/**
 * The invite link players share (/referrals): the same /register intro, with
 * the inviter named and their code carried through the GorkaAPI sign-up.
 * `/register?ref=<code>` lands in the same place.
 */
export default async function ReferralRegisterPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const props = await loadRegisterProps(code)
  return <RegisterIntro {...props} />
}
