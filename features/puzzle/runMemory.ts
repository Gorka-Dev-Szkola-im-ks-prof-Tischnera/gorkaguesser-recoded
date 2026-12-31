import type { PuzzleShot } from './puzzleTypes'

/**
 * What the server does not keep about an unfinished attempt: which pieces already lie in the frame, and where the earlier shots went.
 * It lives in this tab, so a reload in the middle goes on where it stopped. The clock and the number of shots always come from the server.
 */
export interface RunMemory {
  /** which cut of the photo the pieces belong to */
  variant: number
  placed: number[]
  moves: number
  shots: PuzzleShot[]
}

const KEY = 'gg-puzzle-run'

/** `run` is the start of the attempt: another day, or another account in the same tab, starts clean. */
export function readRun(run: string): RunMemory | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as ({ run: string } & RunMemory) | null
    return saved?.run === run && Array.isArray(saved.placed) && Array.isArray(saved.shots) ? saved : null
  } catch {
    return null
  }
}

export function keepRun(run: string, memory: RunMemory) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ run, ...memory }))
  } catch {
    // a private window: a reload deals the pieces again
  }
}
