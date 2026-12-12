import { baseMode } from './shared'
import type { GameMode } from './types'

/**
 * Nagła śmierć: a wrong floor, or no guess at all, and you are out; you
 * stay in the room and watch. Otherwise it scores like Klasyk. If every
 * seat still in missed in the same round, nobody goes out: a round that
 * would end the match with no winner is not a round anyone lost.
 * Ends with one seat left or at the round cap (most points among the
 * survivors wins there, via compareStanding).
 */
export const suddenDeathMode: GameMode = {
  ...baseMode('sudden_death'),
  applyRoundOutcome: (ctx) => {
    const missed = ctx.active.filter((p) => {
      const s = ctx.scored.get(p.username)
      return !s || !s.guessed || s.wrongFloor
    })
    if (missed.length > 0 && missed.length === ctx.active.length) {
      return { gamemode: 'sudden_death', eliminated: [], allMissed: true }
    }
    for (const p of missed) ctx.eliminate(p)
    return { gamemode: 'sudden_death', eliminated: missed.map((p) => p.username) }
  },
}
