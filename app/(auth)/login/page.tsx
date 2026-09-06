import { Suspense } from 'react'
import { isGorkaApiConfigured } from '@/lib/gorkaapi/config'
import { LoginForm } from './LoginForm'

/**
 * Rendered per request, not at build time. Whether the GorkaAPI button exists
 * is a question about this deploy's environment, and a prerendered login page
 * would have baked in the answer from a build that never sees those variables.
 */
export const dynamic = 'force-dynamic'

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm gorkaApiEnabled={isGorkaApiConfigured()} />
    </Suspense>
  )
}
