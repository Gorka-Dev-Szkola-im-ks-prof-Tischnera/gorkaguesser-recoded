import { isGorkaApiConfigured } from '@/lib/gorkaapi/config'
import { RegisterForm } from './RegisterForm'

/**
 * Rendered per request, not at build time — same reason as the login page.
 * Whether the GorkaAPI button exists is a question about this deploy's
 * environment, and a prerendered page would have baked in the answer from a
 * build that never sees those variables.
 *
 * No `Suspense` here: unlike the login form this one reads no search params.
 */
export const dynamic = 'force-dynamic'

export default function RegisterPage() {
  return <RegisterForm gorkaApiEnabled={isGorkaApiConfigured()} />
}
