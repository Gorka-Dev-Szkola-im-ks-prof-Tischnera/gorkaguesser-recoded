'use client'

/**
 * "Efekt kończącego się czasu": the red vignette, shake and heartbeat a round
 * plays when the clock runs low (phase 2, `components/gg/GGLowTimeFx.tsx`).
 *
 * Stored in localStorage under `gg-lowtime-fx` as "1" or "0". A missing key
 * means ON: the effect is part of the game as designed, and a player opts out
 * in the Ustawienia sheet. Nothing here leaves the browser.
 *
 * The effect is CSS-driven, so "Mniej ruchu" and the OS reduced-motion setting
 * already still its shake on their own; this switch is for a player who does
 * not want the red rim at all.
 */
import { useSyncExternalStore } from 'react'
import { LOW_TIME_FX_KEY } from './storageKeys'

export { LOW_TIME_FX_KEY }

const listeners = new Set<() => void>()

/** One-shot read, safe during SSR (answers the default, which is on). */
export function readLowTimeFx(): boolean {
  if (typeof window === 'undefined') return true
  try {
    return localStorage.getItem(LOW_TIME_FX_KEY) !== '0'
  } catch {
    return true
  }
}

export function writeLowTimeFx(on: boolean): void {
  try {
    localStorage.setItem(LOW_TIME_FX_KEY, on ? '1' : '0')
  } catch {
    /* private mode: the change still applies until the tab closes */
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  // Another tab flipping the switch should not leave this one stale.
  const onStorage = (e: StorageEvent) => {
    if (e.key === LOW_TIME_FX_KEY || e.key === null) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/** Live value of the switch. Server render and first paint answer `true`. */
export function useLowTimeFx(): boolean {
  return useSyncExternalStore(subscribe, readLowTimeFx, () => true)
}
