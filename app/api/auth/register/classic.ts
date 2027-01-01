/**
 * Whether this server makes accounts with a nick, an e-mail and a password, next to the school login.
 *
 * On by default. `CLASSIC_REGISTRATION=off` switches it off, and so does a production server without the two Cloudflare Turnstile keys:
 * a form that nothing guards against scripts stays shut. Read per request, never at module scope, so flipping it is a restart, not a
 * rebuild. Accounts that exist keep signing in either way.
 *
 * Kept out of route.ts because a route file may only export HTTP handlers and segment config; the sign-in pages read the same switch.
 */
export function classicRegistrationEnabled(): boolean {
  if (process.env.CLASSIC_REGISTRATION === 'off') return false
  return process.env.NODE_ENV !== 'production' || Boolean(process.env.TURNSTILE_SECRET_KEY && turnstileSiteKey())
}

/** The public half of the Turnstile keys, for the widget on the form. Handed over by the server, so it need not be there at build time. */
export const turnstileSiteKey = (): string | null => process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null
