import { QUICK_MATCH_MODES } from '@/lib/versusModes'
import { QUICK_WINDOWS } from '@/lib/versusRating'
import type { QuickMatchMode } from '@/lib/versusTypes'

/*
 * Who plays whom in the quick match queue. Plain functions: no sockets, no
 * database, and the time comes in as a value. The steps of the window are in
 * lib/versusRating.ts.
 */

export interface WaitingPlayer {
  mode: QuickMatchMode
  /** The hidden quick match rating (lib/versusRating.ts). */
  rating: number
  /** When the wait began, on the same clock as `now` below. */
  queuedAt: number
}

/** How far away a rival may be after this long. Never shrinks as the wait grows. */
export function ratingWindow(waitedMs: number): number {
  let within = QUICK_WINDOWS[0].within
  for (const step of QUICK_WINDOWS) if (waitedMs >= step.afterMs) within = step.within
  return within
}

/**
 * Everybody who can play right now, in pairs. In each pair the one who waited
 * longer comes first. Whoever is in no pair keeps waiting.
 *
 * Two players fit if the gap between their ratings is inside the window of the
 * one who waited LONGER. The closest two go first. The exception is a player
 * whose window is open to anyone: the longest waiting of them picks first, and
 * gets the closest rival there is. Without that, somebody with an unusual rating
 * could be passed over for as long as better fits keep arriving.
 */
export function pairQueue<T extends WaitingPlayer>(waiting: readonly T[], now: number): Array<[T, T]> {
  return QUICK_MATCH_MODES.flatMap((mode) => {
    let left = waiting.filter((p) => p.mode === mode).sort((a, b) => a.queuedAt - b.queuedAt)
    const pairs: Array<[T, T]> = []
    for (let pair = nextPair(left, now); pair; pair = nextPair(left, now)) {
      const [a, b] = pair
      pairs.push(pair)
      left = left.filter((p) => p !== a && p !== b)
    }
    return pairs
  })
}

/** The next pair out of one queue, longest wait first; undefined if nobody fits. */
function nextPair<T extends WaitingPlayer>(left: readonly T[], now: number): [T, T] | undefined {
  let best: [T, T] | undefined
  let bestGap = Infinity
  for (let i = 0; i + 1 < left.length; i++) {
    const window = ratingWindow(now - left[i].queuedAt)
    for (let j = i + 1; j < left.length; j++) {
      const gap = Math.abs(left[i].rating - left[j].rating)
      // Only `<`: of two pairs equally close, the one who waited longer has it.
      if (gap <= window && gap < bestGap) {
        best = [left[i], left[j]]
        bestGap = gap
      }
    }
    // Open to anyone, so this is the longest wait of all: nobody else picks first.
    if (window === Infinity) break
  }
  return best
}
