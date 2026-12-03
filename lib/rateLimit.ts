// Simple in-memory rate limiter shared by API routes.
//
// Per-instance only — adequate for a single-server deployment; replace with a
// Redis/DB-backed store if you ever run multiple replicas.
//
// Two memory safeguards keep the backing Map from growing without bound:
//   1. Expired entries are pruned on every check.
//   2. A hard MAX_ENTRIES ceiling evicts the soonest-to-expire entry if a flood
//      of unique keys (e.g. an attacker rotating IPs/emails) ever outpaces
//      expiry. Without this, a burst of unique keys inside one window could
//      retain tens of thousands of entries until they expire.

export type RateLimitStore = Map<string, { count: number; resetAt: number }>

const MAX_ENTRIES = 10_000

export function createRateLimitStore(): RateLimitStore {
  return new Map()
}

/**
 * Returns true if the request for `key` is allowed, false if it exceeds `limit`
 * within `windowMs`. The first call for a key starts a fresh window.
 */
export function checkRateLimit(
  store: RateLimitStore,
  key: string,
  limit: number,
  windowMs: number,
): boolean {
  const now = Date.now()

  // Prune expired entries so the map shrinks back to baseline at low traffic.
  for (const [k, v] of store) {
    if (v.resetAt < now) store.delete(k)
  }

  const entry = store.get(key)
  if (!entry) {
    // Hard ceiling: if unique keys outpace expiry, drop the oldest-resetting
    // one so the map can never grow without bound.
    if (store.size >= MAX_ENTRIES) {
      let oldestKey: string | undefined
      let oldestReset = Infinity
      for (const [k, v] of store) {
        if (v.resetAt < oldestReset) {
          oldestReset = v.resetAt
          oldestKey = k
        }
      }
      if (oldestKey !== undefined) store.delete(oldestKey)
    }
    store.set(key, { count: 1, resetAt: now + windowMs })
    return true
  }

  if (entry.count >= limit) return false
  entry.count++
  return true
}

/**
 * Give back one attempt counted by `checkRateLimit`. Used by limiters that
 * should only count failures: they count every attempt up front (so a burst of
 * parallel requests cannot all slip past a check made before any of them
 * finished), then refund the ones that turned out to succeed.
 */
export function refundRateLimit(store: RateLimitStore, key: string): void {
  const entry = store.get(key)
  if (entry && entry.count > 0) entry.count--
}

/**
 * The client address to key IP rate limits on.
 *
 * Never the FIRST X-Forwarded-For entry: the client writes that one itself, and
 * the proxy in front only appends. Keying on it let anyone get a fresh bucket
 * per request by sending a random header. Order of trust:
 *
 *   1. `x-real-ip`, which Railway's edge sets to the connecting address
 *      (overwriting anything the client sent).
 *   2. Otherwise the X-Forwarded-For entry added by the nearest trusted proxy:
 *      the last one, or the Nth from the right with TRUSTED_PROXY_HOPS=N when
 *      there is more than one proxy in front of the app.
 *   3. Otherwise 'unknown', which shares one bucket. That fails closed.
 */
export function clientIp(headers: Headers): string {
  const real = headers.get('x-real-ip')?.trim()
  if (real) return real

  const xff = headers.get('x-forwarded-for')
  if (xff) {
    const hops = xff.split(',').map((h) => h.trim()).filter(Boolean)
    const trusted = Math.max(1, parseInt(process.env.TRUSTED_PROXY_HOPS ?? '1', 10) || 1)
    const pick = hops[hops.length - trusted] ?? hops[0]
    if (pick) return pick
  }
  return 'unknown'
}
