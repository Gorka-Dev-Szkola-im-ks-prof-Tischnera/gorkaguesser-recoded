'use client'

import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '@/lib/reducedMotion'

/**
 * A number that rolls to its new value in 600 ms, fast at first. Returns what to show now and whether it is on its way.
 * `onRise` is told how much came in: that is where a purse jingles.
 */
export function useCountUp(value: number, onRise?: (more: number) => void): { shown: number; moving: boolean } {
  const [state, setState] = useState({ shown: value, moving: false })
  const from = useRef(value)
  const rise = useRef(onRise)
  useEffect(() => {
    rise.current = onRise
  })

  useEffect(() => {
    const start = from.current
    if (start === value) return
    from.current = value
    if (value > start) rise.current?.(value - start)
    let frame = 0
    let rest = 0
    if (prefersReducedMotion()) {
      frame = requestAnimationFrame(() => setState({ shown: value, moving: false }))
      return () => cancelAnimationFrame(frame)
    }
    const began = performance.now()
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - began) / 600))
      setState({ shown: Math.round(start + (value - start) * (1 - Math.pow(1 - p, 3))), moving: true })
      if (p < 1) frame = requestAnimationFrame(step)
      else rest = window.setTimeout(() => setState({ shown: value, moving: false }), 250)
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(rest)
    }
  }, [value])

  return state
}
