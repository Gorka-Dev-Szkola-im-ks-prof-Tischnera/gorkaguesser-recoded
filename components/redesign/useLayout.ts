'use client'

import { useSyncExternalStore } from 'react'
import { DESK_HEIGHT, DESK_WIDTH, PHONE_WIDTH, type LayoutSide } from '@/lib/redesign/layoutGuess'
import { useLayoutGuess } from './LayoutGuess'

export interface Layout {
  /** which of the two layouts */
  phone: boolean
  /** a number to count with; for the element that holds the layout use `scale` */
  zoom: number
  /** goes on `style.zoom` of the element that holds the layout. In the first HTML it is a CSS variable, so nothing jumps when React takes over */
  scale: number | string
  /**
   * How tall the screen is in the layout's own pixels, without the notch and the home bar. 844 on the boards, but about 660 on an iPhone
   * under Safari's bars. A screen that does not scroll hangs its lower parts from the bottom and gives its stage what is left:
   * roomFor() on the Main board shows how.
   */
  height: number
  /** how wide the screen is in the same pixels: 390 on a phone, 1300 or more on a computer */
  width: number
  /** the notch and the home bar, in the same pixels. The wall runs under them, buttons do not */
  safe: { top: number; right: number; bottom: number; left: number }
  /** "Powiększenie interfejsu" from the accessibility settings, 1 to 1.5: the layout is that much bigger than the window and can be moved about */
  big: number
  /** the window is too small for the computer's layout even at its smallest: it scrolls */
  small: boolean
}

const between = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const NO_SAFE = { top: 0, right: 0, bottom: 0, left: 0 }
const SCALE = 'var(--gg-zoom, 1)'
const FIRST: Record<LayoutSide, Layout> = {
  ph: { phone: true, zoom: 1, scale: SCALE, height: 844, width: 390, safe: NO_SAFE, big: 1, small: false },
  dt: { phone: false, zoom: 1, scale: SCALE, height: 810, width: 1440, safe: NO_SAFE, big: 1, small: false },
}

function read(): Layout {
  const root = document.documentElement
  const css = getComputedStyle(root)
  const edge = (side: string) => parseFloat(css.getPropertyValue(`--gg-safe-${side}`)) || 0
  const e = { top: edge('top'), right: edge('right'), bottom: edge('bottom'), left: edge('left') }
  const w = window.innerWidth - e.left - e.right
  const h = window.innerHeight - e.top - e.bottom
  // Width alone would give a phone held sideways the phone's layout, 300 px tall.
  const phone = w <= 620 || (w < 900 && h > w)
  const zoom = phone ? between(w / PHONE_WIDTH, 0.82, 1.35) : between(Math.min(h / DESK_HEIGHT, w / DESK_WIDTH), 0.58, 1.5)
  return {
    phone,
    zoom,
    scale: zoom,
    height: h / zoom,
    width: w / zoom,
    safe: { top: e.top / zoom, right: e.right / zoom, bottom: e.bottom / zoom, left: e.left / zoom },
    big: Number(root.getAttribute('data-a11y-zoom') ?? 100) / 100,
    small: !phone && (h / zoom < 740 || w / zoom < 1180),
  }
}

let now: Layout | null = null
let watch: MutationObserver | null = null
const readers = new Set<() => void>()

function changed() {
  now = null
  readers.forEach((tell) => tell())
}

function subscribe(tell: () => void) {
  if (!readers.size) {
    now = null
    window.addEventListener('resize', changed)
    watch = new MutationObserver(changed)
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-a11y-zoom'] })
  }
  readers.add(tell)
  return () => {
    readers.delete(tell)
    if (readers.size) return
    window.removeEventListener('resize', changed)
    watch?.disconnect()
  }
}

/**
 * Two layouts, never a stretched one. The phone's is drawn 390 px wide, the computer's in a window of 1300 x 760. Both are zoomed
 * to the real screen, so proportions stay as designed and nothing on a computer needs a page scroll.
 * What the first HTML is drawn for comes from the root layout (LayoutGuess); `server` overrides it.
 */
export function useLayout(server?: LayoutSide): Layout {
  const guess = useLayoutGuess()
  return useSyncExternalStore(subscribe, () => (now ??= read()), () => FIRST[server ?? guess])
}
