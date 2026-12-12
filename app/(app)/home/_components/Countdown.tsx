'use client'

import { useEffect, useState } from 'react'

/** "7 h 12 min", "12 min", "za chwilę". Minutes only: a seconds tick would
 *  repaint the menu every second for no gain. */
function format(ms: number): string {
  if (ms <= 0) return 'teraz'
  const totalMin = Math.ceil(ms / 60_000)
  if (totalMin <= 1) return 'za chwilę'
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

/**
 * Time left until `target` (epoch ms), ticking every 30 s.
 *
 * The first paint uses the server's clock (`serverNow`), so the server HTML
 * and the hydrated client agree; the real client clock takes over one frame
 * later. Nothing here animates, so there is nothing for reduced motion to stop.
 */
export default function Countdown({
  target,
  serverNow,
  done = 'Nowa rotacja!',
}: {
  target: number
  serverNow: number
  /** Shown once the target has passed. */
  done?: string
}) {
  const [now, setNow] = useState(serverNow)

  useEffect(() => {
    const tick = () => setNow(Date.now())
    const first = requestAnimationFrame(tick)
    const timer = setInterval(tick, 30_000)
    return () => {
      cancelAnimationFrame(first)
      clearInterval(timer)
    }
  }, [])

  const left = target - now
  return (
    <time dateTime={new Date(target).toISOString()}>
      {left <= 0 ? done : format(left)}
    </time>
  )
}
