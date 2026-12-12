import { sitePageMetadata } from '@/components/site/metadata'
import { RegisterIntro } from './RegisterIntro'
import { loadRegisterProps } from './registerProps'

export const metadata = sitePageMetadata({
  title: 'Załóż konto',
  description:
    'Załóż konto w Górka Guesser szkolnym mailem przez GorkaAPI: ranking, XP, monety, karnet sezonowy i versus z ekipą.',
  path: '/register',
})

/**
 * Rendered per request, not at build time: which ways to sign up exist is a
 * question about this deploy's environment (GorkaAPI, CLASSIC_REGISTRATION),
 * and `?ref=` is looked up against the database.
 */
export const dynamic = 'force-dynamic'

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function RegisterPage({ searchParams }: Props) {
  const { ref } = await searchParams
  const props = await loadRegisterProps(typeof ref === 'string' ? ref : null)
  return <RegisterIntro {...props} />
}
