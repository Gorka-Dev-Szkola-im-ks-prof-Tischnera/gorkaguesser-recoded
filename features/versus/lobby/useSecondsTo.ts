import { useEffect, useState } from 'react'

/** Whole seconds until `endsAt` on this device's clock, rounded up; null when nothing is counting. */
export function useSecondsTo(endsAt: number | null): number | null {
  const [tick, setTick] = useState<{ endsAt: number; secs: number } | null>(null)
  useEffect(() => {
    if (endsAt === null) return
    const look = () => {
      const secs = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
      setTick((was) => (was?.endsAt === endsAt && was.secs === secs ? was : { endsAt, secs }))
    }
    const first = setTimeout(look, 0)
    const clock = setInterval(look, 100)
    return () => {
      clearTimeout(first)
      clearInterval(clock)
    }
  }, [endsAt])
  return endsAt !== null && tick?.endsAt === endsAt ? tick.secs : null
}
