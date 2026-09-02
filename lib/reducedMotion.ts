'use client'

/**
 * `prefers-reduced-motion`, in the two shapes this codebase actually needs.
 *
 * The global reduce block in `app/globals.css` already collapses every CSS
 * animation and transition, so most of the app needs nothing at all. These are
 * for the cases CSS cannot reach: rAF loops, Web Animations API decorations,
 * `setTimeout`-driven reveal sequences, and framer-motion (which drives
 * transforms from JS and never sees the media query).
 *
 * This logic used to be copy-pasted into five files in two subtly different
 * shapes, one of which latched at mount and never noticed the setting change.
 */
import { useSyncExternalStore } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

/**
 * One-shot read, safe to call from anywhere including outside React and during
 * SSR (where it answers `false`, because there is no user to ask).
 *
 * Use this for imperative decoration that decides once, at the moment it fires:
 * `flyToTarget`, `burstAt`, a rAF count-up, a reveal timer.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.(QUERY).matches ?? false
}

function subscribe(onChange: () => void): () => void {
  const mq = window.matchMedia?.(QUERY)
  if (!mq) return () => {}
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

/** The server has no media query to read, and `false` is what every call site
 *  defaulted to before this hook existed. */
function serverSnapshot(): boolean {
  return false
}

/**
 * Subscribing version, for components whose render output depends on it.
 *
 * `useSyncExternalStore` rather than the usual effect-plus-state pair: the
 * media query IS an external store, React handles the hydration handoff from
 * `serverSnapshot` for us, and it keeps the lint rule against synchronous
 * `setState` in an effect satisfied for the right reason rather than by
 * hiding the call behind an indirection.
 *
 * Listening for `change` matters as much as the initial read: someone toggling
 * the OS setting mid-session should see it take effect without a reload.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, prefersReducedMotion, serverSnapshot)
}
