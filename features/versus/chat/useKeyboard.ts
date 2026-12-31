import { useEffect } from 'react'
import { useLayout } from '@/components/redesign/useLayout'

/** Smaller differences are the browser's own bars going in and out. */
const LEAST_PX = 80

/**
 * The keyboard of a phone slides over the page and nothing in the layout hears of it. While this is mounted, `--kb` on <html> says how much
 * of the screen it covers, in the page's own (zoomed) pixels: a sheet with a text field stands on it with `bottom: var(--kb, 0px)`.
 */
export function useKeyboard() {
  const { zoom } = useLayout()
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const root = document.documentElement
    const look = () => {
      const covered = window.innerHeight - view.height - view.offsetTop
      root.style.setProperty('--kb', `${covered > LEAST_PX ? Math.round(covered / zoom) : 0}px`)
    }
    view.addEventListener('resize', look)
    view.addEventListener('scroll', look)
    return () => {
      view.removeEventListener('resize', look)
      view.removeEventListener('scroll', look)
      root.style.removeProperty('--kb')
    }
  }, [zoom])
}
