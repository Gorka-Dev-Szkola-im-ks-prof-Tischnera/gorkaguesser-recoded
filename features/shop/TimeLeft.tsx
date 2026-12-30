'use client'

import { useSyncExternalStore } from 'react'

const everySecond = (tick: () => void) => {
  const timer = window.setInterval(tick, 1000)
  return () => window.clearInterval(timer)
}
const second = () => Math.floor(Date.now() / 1000)
const two = (n: number) => String(n).padStart(2, '0')

/** "08:13:42" left until then, ticking. `now` is the server's clock when it made the page, so that both sides draw the same first second. */
export function TimeLeft({ until, now }: { until: string; now: number }) {
  const at = useSyncExternalStore(everySecond, second, () => Math.floor(now / 1000))
  const left = Math.max(0, Math.floor(Date.parse(until) / 1000) - at)
  return <span className="wp4-time">{two(Math.floor(left / 3600))}:{two(Math.floor(left / 60) % 60)}:{two(left % 60)}</span>
}
