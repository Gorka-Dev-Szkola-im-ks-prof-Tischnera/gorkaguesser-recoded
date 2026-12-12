import { baseMode } from './shared'
import type { GameMode } from './types'

/**
 * Klasyk: everyone plays every round, the highest total wins. Nothing
 * happens between rounds.
 */
export const standardMode: GameMode = {
  ...baseMode('standard'),
  applyRoundOutcome: () => ({ gamemode: 'standard' }),
}
