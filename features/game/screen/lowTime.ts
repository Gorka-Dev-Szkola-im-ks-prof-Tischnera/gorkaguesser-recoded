'use client'

import { useEffect, useRef, useState } from 'react'
import { sfx } from '@/lib/redesign/sfx'

/** From how many seconds on the clock is "low": ten, or a third of a short round. */
export const lowFrom = (roundSeconds: number) => Math.max(1, Math.min(10, Math.floor(roundSeconds / 3)))

/** Seconds until `endsAt`, or null while there is no clock. The time is the server's: a page in the background loses none of it. */
export function useSecondsLeft(endsAt: number | null, most: number): number | null {
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (endsAt === null) return
    const tick = () => setNow(Date.now())
    const first = window.setTimeout(tick)
    const timer = window.setInterval(tick, 200)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(timer)
    }
  }, [endsAt])
  return endsAt === null ? null : Math.max(0, Math.min(most, Math.ceil((endsAt - now) / 1000)))
}

/** The last ten seconds tick, and the last five have a heartbeat for players who left that effect on (Ustawienia). */
export function useTicking(left: number | null, heart: boolean) {
  const was = useRef(left)
  useEffect(() => {
    const before = was.current
    was.current = left
    if (left === null || before === null || left >= before || left > 10 || left <= 0) return
    sfx.play('tick', { rate: left <= 3 ? 1.25 : 1, gain: left <= 3 ? 1.4 : 1 })
    if (heart && left <= 5) sfx.play('low', { gain: 0.5 + (5 - left) * 0.12 })
  }, [left, heart])
}
