import { duelMultiplier } from '@/lib/versusModes'
import { baseMode } from './shared'
import type { GameMode } from './types'

/**
 * Pojedynek: one on one, both start on `startHp` (1000 by default). Each
 * round the lower scorer loses the difference, times a multiplier that is
 * 1.0 for rounds 1-3 and grows by 0.5 every two rounds from round 4, so a
 * long duel cannot stall. A tied round costs nobody anything. Out at 0 HP;
 * at the round cap the one with more HP wins (compareStanding).
 */
export const duelMode: GameMode = {
  ...baseMode('duel'),
  applyRoundOutcome: (ctx) => {
    const multiplier = duelMultiplier(ctx.round)
    // Two seats in a duel. If one has left mid-match there is nobody to hit.
    if (ctx.active.length !== 2) {
      return { gamemode: 'duel', duel: { multiplier, damage: 0, diff: 0, loser: null } }
    }
    const [a, b] = ctx.active
    const sa = ctx.scored.get(a.username)?.score ?? 0
    const sb = ctx.scored.get(b.username)?.score ?? 0
    const diff = Math.abs(sa - sb)
    if (diff === 0) {
      return { gamemode: 'duel', duel: { multiplier, damage: 0, diff: 0, loser: null } }
    }
    const loser = sa < sb ? a : b
    const hit = Math.round(diff * multiplier)
    // Through ctx.damage: an armed Tarcza (power-ups) takes the whole hit,
    // and the banner then reports the damage actually dealt, 0.
    const damage = ctx.damage(loser, hit)
    if (damage > 0) ctx.note(loser, { hpLost: damage })
    if (loser.hp <= 0) ctx.eliminate(loser)
    return { gamemode: 'duel', duel: { multiplier, damage, diff, loser: loser.username } }
  },
}
