/**
 * UTC calendar-day helpers.
 *
 * The app rolls every daily thing over at 00:00 UTC — daily reward, shop
 * rotation, ad allowances, quests. That instant must never drift, so all of
 * them derive "today" from the same idiom that lives here:
 *
 *   key   = date.toISOString().slice(0, 10)       // "YYYY-MM-DD"
 *   start = new Date(key + 'T00:00:00.000Z')      // that day's 00:00 UTC
 *   next  = copy of date with setUTCHours(24, 0, 0, 0)
 *
 * UTC has no DST, so a calendar day here is always exactly 86_400_000 ms —
 * which is why `daysBetweenUtcDays` can be plain arithmetic.
 *
 * These are pure: they read only the Date you hand them (defaulting to now).
 */

const MS_PER_DAY = 86_400_000

/** "YYYY-MM-DD" for the UTC calendar day `d` falls in. */
export function utcDayKey(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10)
}

/** 00:00:00.000 UTC of the calendar day `d` falls in. */
export function utcDayStart(d: Date = new Date()): Date {
  return new Date(utcDayKey(d) + 'T00:00:00.000Z')
}

/** The next 00:00:00.000 UTC strictly after the start of `d`'s day. */
export function nextUtcMidnight(d: Date = new Date()): Date {
  const next = new Date(d.getTime())
  next.setUTCHours(24, 0, 0, 0)
  return next
}

/**
 * Whole UTC days from day `a` to day `b`, both "YYYY-MM-DD".
 * Positive when `b` is later, 0 when equal, negative when `b` is earlier.
 */
export function daysBetweenUtcDays(a: string, b: string): number {
  const from = Date.parse(a + 'T00:00:00.000Z')
  const to = Date.parse(b + 'T00:00:00.000Z')
  return Math.round((to - from) / MS_PER_DAY)
}
