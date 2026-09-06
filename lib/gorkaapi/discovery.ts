import { z } from 'zod'
import { requireGorkaApiConfig } from './config'
import { GorkaApiError } from './errors'

/**
 * The provider's `.well-known/openid-configuration`.
 *
 * Endpoint paths are never hardcoded here. The issuer is the stable part of the
 * contract; where the provider puts its authorize and token endpoints is its
 * own business, and node-oidc-provider is free to move them between versions.
 *
 * The document is cached for an hour, and cached on `globalThis` rather than in
 * a module-level variable, because dev-mode hot reloading re-evaluates the
 * module on every edit and would otherwise refetch on every request. Failures
 * are deliberately NOT cached: a provider that was down for a second must not
 * take the login with it for the rest of the hour.
 */

const CACHE_TTL_MS = 60 * 60_000
const FETCH_TIMEOUT_MS = 5_000

const discoverySchema = z.object({
  issuer: z.string(),
  authorization_endpoint: z.url(),
  token_endpoint: z.url(),
  userinfo_endpoint: z.url(),
  end_session_endpoint: z.url().optional(),
})

export interface GorkaApiDiscovery {
  issuer: string
  authorization_endpoint: string
  token_endpoint: string
  userinfo_endpoint: string
  end_session_endpoint?: string
}

interface DiscoveryCache {
  issuer: string
  document: GorkaApiDiscovery
  expiresAt: number
}

const globalForDiscovery = globalThis as unknown as {
  gorkaApiDiscovery: DiscoveryCache | undefined
}

async function fetchOnce(url: string): Promise<unknown> {
  const response = await fetch(url, {
    cache: 'no-store',
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  })
  if (!response.ok) {
    throw new GorkaApiError('provider_down', `discovery responded ${response.status}`)
  }
  return response.json()
}

/**
 * The discovery document, from cache when it is fresh.
 *
 * One retry, because the failure this call actually sees in production is a
 * cold provider container refusing a single connection, not a provider that is
 * genuinely gone.
 */
export async function getDiscovery(): Promise<GorkaApiDiscovery> {
  const { issuer } = requireGorkaApiConfig()

  const cached = globalForDiscovery.gorkaApiDiscovery
  if (cached && cached.issuer === issuer && cached.expiresAt > Date.now()) {
    return cached.document
  }

  const url = `${issuer}/.well-known/openid-configuration`
  let raw: unknown
  try {
    raw = await fetchOnce(url)
  } catch (first) {
    try {
      raw = await fetchOnce(url)
    } catch (second) {
      console.error('gorkaapi: discovery unreachable', first, second)
      throw new GorkaApiError('provider_down', 'discovery unreachable', { cause: second })
    }
  }

  const parsed = discoverySchema.safeParse(raw)
  if (!parsed.success) {
    console.error('gorkaapi: discovery document is malformed', parsed.error.issues[0]?.path)
    throw new GorkaApiError('provider_down', 'discovery document is malformed')
  }

  // The document says where to send the player's browser and where to spend the
  // client secret. Serving one from a host that then claims a different issuer
  // is exactly the mix-up the check exists to stop, so a mismatch is a hard
  // failure rather than a warning.
  if (parsed.data.issuer.replace(/\/+$/, '') !== issuer) {
    console.error('gorkaapi: discovery issuer does not match GORKAAPI_ISSUER')
    throw new GorkaApiError('provider_down', 'discovery issuer mismatch')
  }

  const document: GorkaApiDiscovery = parsed.data
  globalForDiscovery.gorkaApiDiscovery = {
    issuer,
    document,
    expiresAt: Date.now() + CACHE_TTL_MS,
  }
  return document
}
