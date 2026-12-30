import { money } from '@/components/redesign/Island'
import type { LeaderboardEntry, LeaderboardPayload } from '@/app/(app)/leaderboard/leaderboardData'
import { many } from '../words'
import type { Column } from './boards'

/** "Do #13 brakuje 1 poziomu". One more than the difference, because the same number does not take the place. */
export function gapText(c: Column, me: LeaderboardEntry, above: LeaderboardPayload['callerAbove']): string {
  if (!above) return 'Jesteś na szczycie'
  const n = Math.max(1, above.value - c.value(me) + (c.id === 'level' ? 0 : 1))
  return `Do #${above.rank} brakuje ${money(n)} ${many(n, ...c.unit)}`
}
