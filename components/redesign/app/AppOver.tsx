'use client'

import BoostBadge from '@/components/BoostBadge'
import RealtimeProvider from '@/components/realtime/RealtimeProvider'
import { LootLayer } from '@/features/loot/LootLayer'
import { FLIGHT_LAYER_ID } from '@/features/rewards/flightLayer'
import { InRoom } from './InRoom'
import { LAYER } from './Over'
import { usePlayer } from './player'

/**
 * What can turn up over any page of the game, whoever opened it: the way back to a room, the boost that runs, a chest or another loot
 * screen, coins on their way to the purse, a challenge from a friend. The order is LAYER in Over.tsx. One socket per signed-in tab;
 * a guest never opens one for this.
 */
export function AppOver() {
  const player = usePlayer()
  return (
    <>
      <InRoom />
      <BoostBadge />
      <LootLayer />
      <div id={FLIGHT_LAYER_ID} aria-hidden style={{ position: 'fixed', inset: 0, zIndex: LAYER.flight, pointerEvents: 'none' }} />
      {player && <RealtimeProvider />}
    </>
  )
}
