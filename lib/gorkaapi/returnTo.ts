/**
 * Where to send the player once the GorkaAPI flow is over.
 *
 * The value arrives in a query string, survives a round trip through the
 * provider inside the flow cookie, and ends up in a `Location` header. That is
 * an open redirect waiting to happen, so nothing is accepted here that is not
 * unambiguously a path on this site.
 *
 * Unlike the rest of `lib/gorkaapi/`, this module is deliberately pure: no node
 * imports, no Prisma, nothing that cannot be bundled for the browser. The login
 * form has to apply the identical rule to its own `callbackUrl` before handing
 * it to `router.push`, and the surest way for two copies of a rule like this to
 * disagree is to write it twice. So there is one copy and the client imports it.
 *
 * `//evil.example` and `/\evil.example` are the two that catch people out: both
 * are protocol-relative URLs that browsers resolve to another origin, and both
 * start with a slash, so a naive `startsWith('/')` check passes them straight
 * through. Tabs and other control characters are refused too, because the URL
 * parser silently strips them: '/<TAB>/evil.example' is '//evil.example'.
 */

const MAX_LENGTH = 512

/** A throwaway origin to resolve against. Anything that leaves it is rejected. */
const BASE = 'http://same.invalid'

export function safeReturnTo(raw: string | null | undefined): string {
  if (typeof raw !== 'string') return '/'

  const value = raw.trim()
  if (!value || value.length > MAX_LENGTH) return '/'
  if (!value.startsWith('/')) return '/'
  if (value.startsWith('//') || value.startsWith('/\\')) return '/'
  // Any control character or backslash, anywhere. The WHATWG URL parser drops
  // tabs and newlines wherever they appear and treats `\` like `/`, so
  // '/<TAB>/evil.example' passes a prefix check and still resolves to
  // https://evil.example/. CR and LF also matter because this string is
  // written into a Location header.
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return '/'

  // Let the real parser decide, and keep only the path if it stayed on our
  // origin. This catches any spelling the checks above did not think of.
  let url: URL
  try {
    url = new URL(value, BASE)
  } catch {
    return '/'
  }
  if (url.origin !== BASE) return '/'

  const path = url.pathname + url.search + url.hash
  if (path.startsWith('//')) return '/'
  // The API surface answers JSON. Landing a browser there is never what a
  // player wanted, and it is a convenient place to bounce a victim through.
  if (path.startsWith('/api/')) return '/'

  return path
}
