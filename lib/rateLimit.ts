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
