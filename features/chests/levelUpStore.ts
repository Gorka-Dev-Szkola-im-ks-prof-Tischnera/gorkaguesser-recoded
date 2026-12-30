'use client'

import { openScene } from '@/features/loot/lootStore'
import type { UnlockedReward } from '@/lib/apiTypes'

/**
 * A new level of the pass: the prizes come out of the light one by one and each is claimed on the way (POST /api/level-rewards).
 * `unlocked` is `pass.unlocked` from the end of a game, or the rows the pass page is about to claim; `level` the pass level reached.
 * Without anything unlocked it still says "POZIOM 41!", so it is safe to call after every step up.
 */
export function openLevelUp(unlocked: UnlockedReward[], level: number) {
  openScene({ kind: 'level', unlocked, level })
}
