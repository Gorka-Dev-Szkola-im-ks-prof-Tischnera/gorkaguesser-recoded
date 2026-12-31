'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePowerUpStore } from '@/features/versus/powerUpStore'
import { serverSecondsUntil } from '@/features/versus/serverClock'
import { POWER_UP_REFUSALS } from '@/lib/versusPowerUps'
import type { PowerUpKey, PowerUpSelfState } from '@/lib/versusTypes'

/** The picture, the colour and the sound of each power-up. Its name and its rule come from lib/versusPowerUps.ts. */
export const POWER_UP_LOOK: Record<PowerUpKey, { icon: string; color: string; sound: 'ptime' | 'phalf' | 'pshield' }> = {
  extra_time: { icon: 'k-stop', color: '#ffd02e', sound: 'ptime' },
  floor_hint: { icon: 'k-lift', color: '#22c9e0', sound: 'phalf' },
  narrow: { icon: 'k-comp', color: '#ff3d9a', sound: 'phalf' },
  shield: { icon: 'k-crest', color: '#8fd41f', sound: 'pshield' },
  clear_view: { icon: 'k-spon', color: '#ff6b1a', sound: 'phalf' },
}

/**
 * This tab's power-ups in this room and round. A state from the round before (the server's fresh one is a packet behind
 * `game_started`) keeps the hand but drops everything that was for that round only.
 */
export function usePowerUpSelf(roomCode: string | null | undefined, round: number): PowerUpSelfState | null {
  const self = usePowerUpStore((s) => s.self)
  return useMemo(() => {
    if (!self || !roomCode || self.roomCode !== roomCode) return null
    if (self.round === round) return self
    return { ...self, round, usedThisRound: null, deadlineAt: null, hint: null, clearView: false }
  }, [self, roomCode, round])
}

/** Whole seconds until `at` (epoch ms on the server's clock, as every deadline of a match is), ticking; null when `at` is null. */
export function useSecondsUntil(at: number | null): number | null {
  const [tick, setTick] = useState<{ at: number; secs: number } | null>(null)
  useEffect(() => {
    if (at === null) return
    const update = () => setTick({ at, secs: serverSecondsUntil(at) })
    const first = setTimeout(update, 0)
    const id = setInterval(update, 500)
    return () => {
      clearTimeout(first)
      clearInterval(id)
    }
  }, [at])
  return at !== null && tick?.at === at ? tick.secs : null
}

/** Why this power-up cannot be used right now, or null when it can. The server checks all of it again. */
export function powerUpBlocker(self: PowerUpSelfState, key: PowerUpKey, o: { hasGuessed: boolean; timeUp: boolean; pending: PowerUpKey | null }): string | null {
  if (!self.enabled) return self.off === 'opted_out' ? POWER_UP_REFUSALS.optedOut : POWER_UP_REFUSALS.off
  if (o.pending) return 'Chwila, serwer odpowiada.'
  if (self.usedThisRound) return POWER_UP_REFUSALS.usedThisRound
  if (!self.allowed.includes(key)) return POWER_UP_REFUSALS.notAllowed
  if (key === 'shield') return self.shieldArmed ? POWER_UP_REFUSALS.shieldArmed : null
  if (o.hasGuessed) return POWER_UP_REFUSALS.guessed
  if (o.timeUp) return POWER_UP_REFUSALS.timeUp
  return null
}
