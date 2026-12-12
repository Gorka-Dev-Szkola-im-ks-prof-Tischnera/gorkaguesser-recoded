/**
 * The versus server's clock, as seen from this tab.
 *
 * Round deadlines (`roundEndsAt`, the +15 s `deadlineAt`, a results `nextAt`)
 * are epoch ms on the SERVER's clock. Counting them down against Date.now()
 * made a phone whose clock runs a few seconds off show the wrong time left,
 * and fire the red low-time screen and shake at the wrong moment. Every
 * payload that carries a deadline also carries `serverNow`, and the offset
 * learned from the latest one is applied here.
 *
 * The offset is short by the one-way network delay (the packet is read after
 * it was stamped), so the clock reads a little behind the server at worst:
 * the time left shows a fraction of a second long, never short.
 */

let offsetMs = 0

/** Learn the offset from a payload's `serverNow` (epoch ms on the server). */
export function noteServerNow(serverNow: number | undefined | null): void {
  if (typeof serverNow !== 'number' || !Number.isFinite(serverNow) || serverNow <= 0) return
  offsetMs = serverNow - Date.now()
}

/** Now, on the server's clock (epoch ms). */
export function serverNow(): number {
  return Date.now() + offsetMs
}

/** Whole seconds until `at` (server epoch ms), never negative. */
export function serverSecondsUntil(at: number): number {
  return Math.max(0, Math.ceil((at - serverNow()) / 1000))
}
