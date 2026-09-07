'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { MotionConfig } from 'framer-motion'
import {
  A11Y_DEFAULTS,
  A11Y_STORAGE_KEY,
  applyA11ySettings,
  parseA11ySettings,
  type A11ySettings,
} from '@/lib/accessibility'

/* ── The store ────────────────────────────────────────────────────────────
   `localStorage` IS an external store, so it is read through
   `useSyncExternalStore` rather than an effect-plus-state pair — the same
   reasoning, and the same shape, as lib/reducedMotion.ts.

   That buys three things: React owns the hydration handoff (the server renders
   the defaults, the client swaps in the stored settings with no mismatch
   warning), a second tab writing the key updates this one, and no cascading
   render on mount.

   `snapshot` is cached against the raw string because `getSnapshot` must
   return a referentially stable value: parsing on every call would hand React
   a fresh object each time and spin forever.
   ─────────────────────────────────────────────────────────────────────────── */

const listeners = new Set<() => void>()
let snapshot: A11ySettings = A11Y_DEFAULTS
let snapshotRaw: string | null = null
let snapshotPrimed = false

function readRaw(): string | null {
  try {
    return localStorage.getItem(A11Y_STORAGE_KEY)
  } catch {
    /* private mode or storage disabled: the defaults are a usable interface */
    return null
  }
}

function getSnapshot(): A11ySettings {
  const raw = readRaw()
  if (!snapshotPrimed || raw !== snapshotRaw) {
    snapshotRaw = raw
    snapshot = parseA11ySettings(raw)
    snapshotPrimed = true
  }
  return snapshot
}

/** The server has no storage to read, so it renders the design as drawn. */
function getServerSnapshot(): A11ySettings {
  return A11Y_DEFAULTS
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange)
  // Another tab changing the settings should not leave this one stale.
  window.addEventListener('storage', onChange)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('storage', onChange)
  }
}

function write(next: A11ySettings): void {
  applyA11ySettings(next, document.documentElement)
  try {
    localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(next))
  } catch {
    /* the change is on the page already; it just will not survive a reload */
  }
  for (const listener of listeners) listener()
}

export interface UseAccessibility {
  settings: A11ySettings
  set: <K extends keyof A11ySettings>(key: K, value: A11ySettings[K]) => void
  reset: () => void
}

/**
 * Read and write the accessibility switches offered at /dostepnosc.
 *
 * No provider required: the store is module state, so a control can sit
 * anywhere. `AccessibilityProvider` exists for the one thing a store cannot
 * do on its own, which is tell framer-motion to stand down.
 */
export function useAccessibility(): UseAccessibility {
  const settings = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  const set = useCallback<UseAccessibility['set']>(
    (key, value) => write({ ...getSnapshot(), [key]: value }),
    [],
  )
  const reset = useCallback(() => write(A11Y_DEFAULTS), [])

  return { settings, set, reset }
}

/**
 * Applies the one setting CSS cannot reach.
 *
 * The inline boot script in `app/layout.tsx` has already stamped the stored
 * settings onto `<html>` by the time React runs, and the rules keyed on those
 * attributes in globals.css do almost all of the work. framer-motion is the
 * exception: it drives transforms from JS and never sees a media query or an
 * attribute, so without this it would keep animating for a player who asked it
 * not to.
 *
 * `reducedMotion="user"` stays the floor, so the OS setting still wins on its
 * own. The switch can only ever add reduction, never take it away.
 */
export default function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const { settings } = useAccessibility()
  return <MotionConfig reducedMotion={settings.reduceMotion ? 'always' : 'user'}>{children}</MotionConfig>
}
