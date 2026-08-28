/**
 * The site's public origin.
 *
 * It was hardcoded as 'https://gorkaguesser.pl' in two files, which meant every
 * preview, staging and local build emitted production OpenGraph URLs — so a
 * link preview of a non-production deploy silently pulled production images and
 * looked like it worked.
 *
 * `NEXT_PUBLIC_SITE_URL` has to be read as a literal `process.env.…` reference
 * for Next to inline it into the client bundle, so it is read exactly once,
 * here.
 */

const FALLBACK = 'https://gorkaguesser.pl'

function normalise(raw: string | undefined): string {
  const value = (raw ?? '').trim()
  if (!value) return FALLBACK
  const withScheme = /^https?:\/\//.test(value) ? value : `https://${value}`
  return withScheme.replace(/\/+$/, '')
}

/** Origin with no trailing slash, e.g. `https://gorkaguesser.pl`. */
export const SITE_URL = normalise(process.env.NEXT_PUBLIC_SITE_URL)

/** `metadataBase` for the root layout; every relative OG path resolves against it. */
export const SITE_ORIGIN = new URL(SITE_URL)

/** Absolute URL for a site-relative path. */
export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`
}
