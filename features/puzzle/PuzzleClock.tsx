'use client'

import { useEffect, useState } from 'react'
import { clockText } from './puzzleText'

/**
 * The clock of the attempt. It counts from the moment the server stamped, so a reload does not reset it.
 *
 * `serverNow` is there for phones whose own clock is minutes out: without it a run could open with two minutes already gone. The time that
 * counts is measured on the server; this one only shows it.
 */
export default function PuzzleClock({ startedAt, serverNow, stopped }: { startedAt: string; serverNow: string; stopped: boolean }) {
  const [elapsed, setElapsed] = useState<number | null>(null)

  useEffect(() => {
    if (stopped) return
    const from = Date.parse(startedAt) + Date.now() - Date.parse(serverNow)
    const tick = () => setElapsed(Date.now() - from)
    // the first look comes at once, the rest four times a second, so no second is skipped
    const first = window.setTimeout(tick)
    const timer = window.setInterval(tick, 250)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(timer)
    }
  }, [startedAt, serverNow, stopped])

  const text = clockText(elapsed)
  return <span className="pzclk" role="timer" aria-label={`Czas: ${text}`}>{text}</span>
}
