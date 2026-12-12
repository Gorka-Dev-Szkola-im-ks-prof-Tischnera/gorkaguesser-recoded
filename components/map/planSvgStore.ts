'use client'

import { useEffect, useSyncExternalStore } from 'react'

/**
 * Loads a floor-plan SVG once per page and shares it between every map that
 * shows it (the drawer, the answer map, a hidden tab). The file is fetched as
 * text and its inner markup is inlined, so the plan's classes can be themed
 * from CSS, which an <img> or an <image> would not allow.
 *
 * Nothing is parsed on the server: the markup goes into the page as is.
 */

export type PlanSvgState =
  | { status: 'loading' }
  | { status: 'ready'; markup: string }
  | { status: 'error' }

const LOADING: PlanSvgState = { status: 'loading' }
const ERROR: PlanSvgState = { status: 'error' }
const cache = new Map<string, PlanSvgState>()
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The part between <svg ...> and </svg>, without comments. */
function innerMarkup(text: string): string {
  const open = text.indexOf('<svg')
  const start = open >= 0 ? text.indexOf('>', open) + 1 : 0
  const end = text.lastIndexOf('</svg>')
  return text.slice(start, end > start ? end : undefined).replace(/<!--[\s\S]*?-->/g, '')
}

/** Starts the download if nobody has yet. Safe to call during render. */
export function preloadPlanSvg(src: string) {
  if (typeof window === 'undefined' || cache.has(src)) return
  cache.set(src, LOADING)
  fetch(src)
    .then((res) => {
      if (!res.ok) throw new Error(String(res.status))
      return res.text()
    })
    .then((text) => {
      cache.set(src, { status: 'ready', markup: innerMarkup(text) })
      emit()
    })
    .catch(() => {
      cache.set(src, { status: 'error' })
      emit()
    })
}

/**
 * The markup of one plan, or its loading or error state. `null` src means
 * this floor has no vector plan, and reads as an error so the caller falls
 * back to the PNG.
 */
export function usePlanSvg(src: string | null, prefetch: readonly string[] = []): PlanSvgState {
  const state = useSyncExternalStore(
    subscribe,
    () => (src ? cache.get(src) ?? LOADING : ERROR),
    () => (src ? LOADING : ERROR),
  )
  const prefetchKey = prefetch.join('|')
  useEffect(() => {
    if (src) preloadPlanSvg(src)
    // The other floors of the building, so switching floors is instant.
    for (const other of prefetchKey ? prefetchKey.split('|') : []) preloadPlanSvg(other)
  }, [src, prefetchKey])
  return state
}

/**
 * Makes one copy of a plan safe to sit next to other copies in the same
 * document: element ids become data attributes, and the hatch patterns get
 * ids unique to this instance. Two maps sharing `#fp-hatch-wc` would both
 * paint from whichever came first, and a first copy inside a hidden tab
 * paints nothing at all.
 */
export function scopePlanMarkup(markup: string, scope: string): string {
  return markup
    .replace(/<g id="([a-z]+)"/g, '<g data-layer="$1"')
    .replace(/ id="(p\d-[^"]+)"/g, ' data-id="$1"')
    .replace(/id="fp-hatch-([a-z]+)"/g, `id="${scope}-hatch-$1"`)
    .replace(/url\(#fp-hatch-([a-z]+)\)/g, `url(#${scope}-hatch-$1)`)
}
