/**
 * Where GorkaAPI's step-by-step sign-up help lives: `<issuer>/pomoc`.
 *
 * The wizard is a page on GorkaAPI itself (CSS only, no script), so this is a
 * plain link and the only thing it needs from this deploy is the issuer. It
 * deliberately does not wait for the client id and secret: a deploy that has
 * the issuer but not yet its own client can still point a student at the help.
 * No issuer, no link (the caller hides it).
 *
 * Read per request on the server, never inlined into the bundle, so pointing
 * the game at another GorkaAPI is a restart.
 *
 * `email`, `imie` and `nazwisko` prefill the wizard's first steps; the wizard
 * validates them again on its side.
 */
export function gorkaApiHelpUrl(prefill?: { email?: string; imie?: string; nazwisko?: string }): string | null {
  const issuer = (process.env.GORKAAPI_ISSUER ?? '').trim().replace(/\/+$/, '')
  if (!issuer) return null

  let url: URL
  try {
    url = new URL(`${issuer}/pomoc`)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null

  if (prefill?.email) url.searchParams.set('email', prefill.email)
  if (prefill?.imie) url.searchParams.set('imie', prefill.imie)
  if (prefill?.nazwisko) url.searchParams.set('nazwisko', prefill.nazwisko)
  return url.toString()
}
