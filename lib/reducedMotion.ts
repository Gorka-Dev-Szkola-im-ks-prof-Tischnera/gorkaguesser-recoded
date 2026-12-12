'use client'

/**
 * "Reduce motion", in the two shapes this codebase actually needs.
 *
 * Two sources say a player wants less movement, and both count:
 *   1. the OS-level `prefers-reduced-motion: reduce` media query;
 *   2. the in-app "mniej ruchu" switch, which `lib/accessibility.ts` mirrors
 *      onto `<html>` as the `data-a11y-motion` attribute.
 *
 * The global reduce blocks in `app/globals.css` (the media query and
 * `:root[data-a11y-motion]`) already collapse every CSS animation and
 * transition, so most of the app needs nothing at all. These helpers are for
 * the cases CSS cannot reach: rAF loops, Web Animations API decorations,
 * `setTimeout`-driven reveal sequences, and framer-motion (which drives
 * transforms from JS and never sees the media query or the attribute).
 *
 * This logic used to be copy-pasted into five files in two subtly different
 * shapes, one of which latched at mount and never noticed the setting change.
 */
import { useSyncExternalStore } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

/** The attribute `applyA11ySettings` sets on `<html>` for the in-app switch. */
export const A11Y_MOTION_ATTR = 'data-a11y-motion'

/**
 * One-shot read, safe to call from anywhere including outside React and during
 * SSR (where it answers `false`, because there is no user to ask).
 *
 * Use this for imperative decoration that decides once, at the moment it fires:
 * `flyToTarget`, `burstAt`, a rAF count-up, a reveal timer.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  if (document.documentElement.hasAttribute(A11Y_MOTION_ATTR)) return true
  return window.matchMedia?.(QUERY).matches ?? false
}

/**
 * Fires `onChange` when either source flips: the OS media query, or the
 * attribute on `<html>` (watched with a MutationObserver, because the in-app
 * switch is a DOM attribute and has no event of its own).
 */
function subscribe(onChange: () => void): () => void {
  const mq = window.matchMedia?.(QUERY)
  mq?.addEventListener('change', onChange)

  const observer =
    typeof MutationObserver === 'undefined'
      ? null
      : new MutationObserver(onChange)
  observer?.observe(document.documentElement, { attributes: true, attributeFilter: [A11Y_MOTION_ATTR] })

  return () => {
    mq?.removeEventListener('change', onChange)
    observer?.disconnect()
  }
}

/** The server has no media query or attribute to read, and `false` is what
 *  every call site defaulted to before this hook existed. */
function serverSnapshot(): boolean {
  return false
}

/**
 * Subscribing version, for components whose render output or effects depend
 * on it.
 *
 * `useSyncExternalStore` rather than the usual effect-plus-state pair: the
 * media query and the `<html>` attribute ARE external stores, React handles
 * the hydration handoff from `serverSnapshot` for us, and it keeps the lint
 * rule against synchronous `setState` in an effect satisfied for the right
 * reason rather than by hiding the call behind an indirection.
 *
 * Listening for changes matters as much as the initial read: someone toggling
 * the OS setting or the "mniej ruchu" switch mid-session should see it take
 * effect without a reload.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, prefersReducedMotion, serverSnapshot)
}
