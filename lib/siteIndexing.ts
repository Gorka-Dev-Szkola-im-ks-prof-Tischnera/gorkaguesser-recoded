/**
 * Keep a non-production deploy out of search engines.
 *
 * A test server (Railway "testing") runs with its own NEXT_PUBLIC_SITE_URL, so
 * its canonicals, sitemap and OpenGraph URLs point at itself, and it serves a
 * copy of real players' public profiles. Set `SITE_NOINDEX=1` there and:
 *
 *   - proxy.ts adds `X-Robots-Tag: noindex, nofollow` to every response
 *     (runtime, so it holds even for pages prerendered at build time);
 *   - app/robots.ts disallows everything and drops the sitemap line;
 *   - the root layout's metadata says `robots: noindex, nofollow`.
 *
 * Never set it in production. Plain server env, read at request time by the
 * proxy and robots.txt; the layout metadata reads it at build time, so set it
 * before the first build on a test environment.
 */
export function siteNoindex(): boolean {
  return /^(1|true|on|yes)$/i.test((process.env.SITE_NOINDEX ?? '').trim())
}

/** The header value proxy.ts sends when siteNoindex() is on. */
export const NOINDEX_HEADER = 'noindex, nofollow'
