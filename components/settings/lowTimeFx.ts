'use client'

/**
 * "Efekt kończącego się czasu": the red rim, the shake and the heartbeat of a round whose time runs out. Kept in localStorage under
 * `gg-lowtime-fx` as "1" or "0"; a missing key means on, because the effect is part of the game and a player opts out in the settings.
 * "Mniej ruchu" stops the shake by itself. This switch is for a player who does not want the red rim at all.
 */
import { useSyncExternalStore } from 'react'
import { LOW_TIME_FX_KEY } from './storageKeys'

const listeners = new Set<() => void>()

function readLowTimeFx(): boolean {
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
