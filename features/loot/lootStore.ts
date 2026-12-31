'use client'

import { create } from 'zustand'
import type { UnlockedReward } from '@/lib/apiTypes'
import type { DrinkRequest, GiftRequest, WearRequest } from './types'

/** The screens this store opens. A chest has its own store (features/chests/chestStore.ts), because the server is in the middle of it. */
export type LootScene =
  | { kind: 'drink'; ask: DrinkRequest }
  | { kind: 'wear'; ask: WearRequest }
  | { kind: 'gift'; ask: GiftRequest }
  | { kind: 'level'; unlocked: UnlockedReward[]; level: number }

/** One scene at a time: the next one waits until the player has left the one before. */
export const useLootStore = create<{ scenes: (LootScene & { n: number })[] }>(() => ({ scenes: [] }))

let n = 0
export function openScene(scene: LootScene) {
  useLootStore.setState((s) => ({ scenes: [...s.scenes, { ...scene, n: ++n }] }))
}

/** The player has left the scene `which`. */
export function closeScene(which: number) {
  useLootStore.setState((s) => ({ scenes: s.scenes.filter((x) => x.n !== which) }))
}
