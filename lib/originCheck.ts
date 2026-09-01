import { NextResponse } from 'next/server'
import { SITE_URL } from '@/lib/siteUrl'

/**
 * Origin allow-listing for cookie-authenticated, state-changing route handlers.
 *
 * Next.js gives Server Actions an Origin/Host comparison for free. Route
 * handlers get nothing — they are an escape hatch, and CSRF is the
 * application's problem there. Any POST that mutates state on the strength of
 * a session cookie alone can be fired by a page the attacker controls, using
 * the victim's cookie, without ever reading the response.
 *
 * The allow-list is built from configuration, never from the request. `Host`
 * and `X-Forwarded-Host` are client-supplied and trusting either to decide
 * "is this same-origin?" answers the question with the attacker's own input.
 *
 * `Origin` is sent by every browser on a non-GET request, so its absence on a
 * POST means the caller is not a browser — which is not automatically hostile,
 * but is also not something a cookie-authenticated mutation needs to serve.
 * `Referer` is the fallback for the handful of privacy tools that strip
 * `Origin` but keep a same-origin referrer.
 */

/** Configured origins this app is legitimately served from. */
function allowedOrigins(): string[] {
  const configured = [
    SITE_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXTAUTH_URL,
  ]

  const origins = new Set<string>()
  for (const value of configured) {
    if (!value) continue
    try {
      origins.add(new URL(value).origin)
    } catch {
      // A malformed env var must not widen the allow-list; skip it.
    }
  }
  return [...origins]
}

/** The origin of a header value, or null if it is absent or unparseable. */
function originOf(value: string | null): string | null {
  if (!value || value === 'null') return null
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

/**
 * Returns a `403` to send back when the request did not come from this site,
 * or `null` when it did and the handler should continue.
 */
export function requireSameOrigin(request: Request): NextResponse | null {
  const origin =
    originOf(request.headers.get('origin')) ?? originOf(request.headers.get('referer'))

  if (origin && allowedOrigins().includes(origin)) return null

  return NextResponse.json({ error: 'Nieprawidłowe źródło żądania' }, { status: 403 })
}
