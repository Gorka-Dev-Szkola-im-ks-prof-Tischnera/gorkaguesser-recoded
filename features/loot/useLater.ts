import { useCallback, useEffect, useRef } from 'react'

/** setTimeout that ends with the screen: what was planned does not happen on a screen that is gone. */
export function useLater() {
  const timers = useRef(new Set<number>())
  useEffect(() => {
    const all = timers.current
    return () => all.forEach((t) => window.clearTimeout(t))
  }, [])
  return useCallback((run: () => void, ms: number) => {
    const t = window.setTimeout(() => {
      timers.current.delete(t)
      run()
    }, ms)
    timers.current.add(t)
  }, [])
}
