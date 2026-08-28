/**
 * Seeded, reproducible randomness.
 *
 * `Math.random()` is fine for shuffling a round in one player's browser, but it
 * cannot generate *daily* content: every player has to be served the same
 * challenge for the same UTC day, and the server has to be able to recompute it
 * later to validate a submission. So anything day-scoped seeds a PRNG from the
 * day key instead of rolling dice:
 *
 *   const rnd = mulberry32(dayHash(utcDayKey()))
 *
 * Same day key in, same sequence out — on the server, on a second server, and
 * on a replay a week later. Derive the seed on the server and treat its output
 * as authoritative; never let a client hand you the seed it "should" have got.
 *
 * Everything here is pure: no I/O, no Date access, no module-level state.
 */

/**
 * Mulberry32 — the standard 32-bit PRNG. Returns a generator producing floats
 * in [0, 1). Fast, tiny period-2^32 generator; good enough to pick content,
 * not a CSPRNG — never use it for tokens, secrets or anything security-bearing.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return function next(): number {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * A stable unsigned 32-bit seed for a "YYYY-MM-DD" day key.
 *
 * `counter` lets one day drive several independent streams (round 0, round 1,
 * the shop roll, …) without them correlating; it is avalanched, so adjacent
 * counters give completely unrelated seeds. `dayHash(k)` === `dayHash(k, 0)`.
 */
export function dayHash(dateKey: string, counter = 0): number {
  // FNV-1a over the key, then mix the counter in and avalanche.
  let h = 2166136261 >>> 0
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  h = (h ^ (counter >>> 0)) >>> 0
  h = Math.imul(h, 16777619) >>> 0
  h ^= h >>> 16
  h = Math.imul(h, 2246822507) >>> 0
  h ^= h >>> 13
  h = Math.imul(h, 3266489909) >>> 0
  h ^= h >>> 16
  return h >>> 0
}

/**
 * Pick one item, each weighted by `weightOf`. Consumes exactly one `rnd()` call
 * whatever the input, so a caller's stream stays aligned across picks.
 *
 * Non-finite or non-positive weights count as zero. If every weight is zero the
 * pick falls back to uniform rather than failing. Throws on an empty list.
 */
export function pickWeighted<T>(items: T[], weightOf: (t: T) => number, rnd: () => number): T {
  if (items.length === 0) throw new Error('pickWeighted: items must not be empty')

  const weights = items.map((item) => {
    const w = weightOf(item)
    return Number.isFinite(w) && w > 0 ? w : 0
  })
  const total = weights.reduce((sum, w) => sum + w, 0)
  const roll = rnd()

  if (total <= 0) return items[Math.min(items.length - 1, Math.floor(roll * items.length))]

  const target = roll * total
  let acc = 0
  for (let i = 0; i < items.length; i++) {
    acc += weights[i]
    if (target < acc) return items[i]
  }
  // Only reachable through floating-point drift on the last bucket.
  return items[items.length - 1]
}
