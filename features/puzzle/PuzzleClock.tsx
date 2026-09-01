'use client'

import { useEffect, useState } from 'react'
import { formatPuzzleTime } from '@/lib/puzzle'

/**
 * The run clock.
 *
 * Driven from the server's `startedAt`, not from a local start time, so it
 * survives a reload and cannot be shortened by a client that lies.
 *
 * ── Why the skew correction ────────────────────────────────────────────────
 * `startedAt` is a server instant and `Date.now()` is the device's idea of now.
 * On a phone whose clock is two minutes fast the difference between them opens
 * the run already showing 2:00. That was invisible before, because no clock was
 * displayed and every duration was computed server-side. It is not invisible any
 * more, so `/start` returns `serverNow` and the offset is subtracted here.
 */
export default function PuzzleClock({
  startedAt,
  serverNow,
  frozenMs,
  className = '',
}: {
  /** ISO instant the server stamped when the run began. */
  startedAt: string
  /** ISO instant the server believed it was when it said so. */
  serverNow: string
  /** Once the run is over, show this instead of counting. */
  frozenMs?: number | null
  className?: string
}) {
  const [elapsed, setElapsed] = useState(0)

  /* All of the clock arithmetic lives in here rather than in the render body:
     `Date.now()` is impure, and reading it while rendering makes the component's
     output depend on when React happens to re-run it. The first tick lands a
     tenth of a second in, which is also the resolution `formatPuzzleTime`
     prints — anything faster is repaints nobody can read. */
  useEffect(() => {
    if (frozenMs != null) return
    const startMs = Date.parse(startedAt)
    const skew = Date.now() - Date.parse(serverNow)
    const id = setInterval(() => setElapsed(Math.max(0, Date.now() - skew - startMs)), 100)
    return () => clearInterval(id)
  }, [startedAt, serverNow, frozenMs])

  return (
    <span className={className} aria-label="Czas" role="timer">
      {formatPuzzleTime(frozenMs ?? elapsed)}
    </span>
  )
}
