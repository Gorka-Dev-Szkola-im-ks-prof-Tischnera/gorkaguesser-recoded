import { absoluteUrl } from '@/lib/siteUrl'
import { GorkaApiError } from './errors'

/**
 * Configuration for the GorkaAPI (school SSO) login.
 *
 * Read lazily, inside the functions, never at module scope. `next build`
 * evaluates every module in this app with none of these variables set, so a
 * top-level `process.env.GORKAAPI_CLIENT_ID!` would turn a missing optional
 * feature into a broken build. The feature is simply off when the three
 * required variables are not all present, and every entry point checks that
 * before doing anything.
 *
 * There is deliberately no `NEXT_PUBLIC_` mirror of any of this. The browser
 * learns whether the button should be rendered from a server component and
 * from `/api/profile`, so enabling or disabling the provider is a restart, not
 * a rebuild.
 */

/**
 * `class` is GorkaAPI's own scope: it carries the student's class and the
 * graduation flag, which is the whole reason this app talks to the provider
 * rather than to a generic OIDC server.
 */
export const GORKAAPI_SCOPE = 'openid profile email class'

export interface GorkaApiConfig {
  issuer: string
  clientId: string
  clientSecret: string
  redirectUri: string
}

/** Trailing slashes would make the `iss` comparison in the callback fail. */
function trimIssuer(raw: string): string {
  return raw.trim().replace(/\/+$/, '')
}

/** The configuration, or null when the feature is not set up on this deploy. */
export function getGorkaApiConfig(): GorkaApiConfig | null {
  const issuer = trimIssuer(process.env.GORKAAPI_ISSUER ?? '')
  const clientId = (process.env.GORKAAPI_CLIENT_ID ?? '').trim()
  const clientSecret = process.env.GORKAAPI_CLIENT_SECRET ?? ''

  if (!issuer || !clientId || !clientSecret) return null

  // The redirect URI has to match the one registered with the provider byte for
  // byte, so it is overridable; the default is right whenever SITE_URL is.
  const redirectUri =
    (process.env.GORKAAPI_REDIRECT_URI ?? '').trim() ||
    absoluteUrl('/api/auth/gorkaapi/callback')

  return { issuer, clientId, clientSecret, redirectUri }
}

/** Whether the login button should exist at all. */
export function isGorkaApiConfigured(): boolean {
  return getGorkaApiConfig() !== null
}

/**
 * The configuration for code that cannot proceed without it. Callers that can
 * render a "temporarily unavailable" state should use `getGorkaApiConfig`
 * instead of catching this.
 */
export function requireGorkaApiConfig(): GorkaApiConfig {
  const config = getGorkaApiConfig()
  if (!config) throw new GorkaApiError('disabled', 'GorkaAPI is not configured')
  return config
}
