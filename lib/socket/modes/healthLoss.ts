import { hpThreshold } from '@/lib/versusTypes'
import { baseMode } from './shared'
import type { GameMode } from './types'

/**
 * Utrata HP: a round score under the round's threshold costs the missing
 * points from HP, and the threshold climbs 12% a round. Out at 0 HP.
 */
export const healthLossMode: GameMode = {
  ...baseMode('health_loss'),
  applyRoundOutcome: (ctx) => {
    const threshold = hpThreshold(ctx.round)
    for (const player of ctx.active) {
      const score = ctx.scored.get(player.username)?.score ?? 0
      if (score >= threshold) continue
      // Through ctx.damage, so an armed Tarcza takes the hit (and no note).
      const lost = ctx.damage(player, threshold - score)
      if (lost > 0) ctx.note(player, { hpLost: lost })
      if (player.hp <= 0) ctx.eliminate(player)
    }
    return { gamemode: 'health_loss', hpThreshold: threshold }
  },
}
