import { sitePageMetadata } from '@/components/site/metadata'
import { Suspense } from 'react'
import { isGorkaApiConfigured } from '@/lib/gorkaapi/config'
import { gorkaApiHelpUrl } from '@/features/auth/gorkaApiHelp'
import { LoginForm } from './LoginForm'

export const metadata = sitePageMetadata({
  title: 'Zaloguj się',
  description: 'Zaloguj się do Górka Guesser szkolnym kontem GorkaAPI albo kontem z hasłem.',
  path: '/login',
})

/**
 * Rendered per request, not at build time. Whether the GorkaAPI button and the
 * help link exist is a question about this deploy's environment, and a
 * prerendered login page would have baked in the answer from a build that
 * never sees those variables.
 */
export const dynamic = 'force-dynamic'

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm gorkaApiEnabled={isGorkaApiConfigured()} helpUrl={gorkaApiHelpUrl()} />
    </Suspense>
  )
}
