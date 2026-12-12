import { baseMode } from './shared'
import type { GameMode } from './types'

/**
 * Najlepszy wynik: after every round the lowest round score goes out (all
 * of them on a tie), unless everyone tied, which knocks out nobody.
 */
export const bestScoreMode: GameMode = {
  ...baseMode('best_score'),
  applyRoundOutcome: (ctx) => {
    const out: string[] = []
    if (ctx.active.length > 1) {
      const scoreOf = (username: string) => ctx.scored.get(username)?.score ?? 0
      const minScore = Math.min(...ctx.active.map((p) => scoreOf(p.username)))
      const losers = ctx.active.filter((p) => scoreOf(p.username) === minScore)
      if (losers.length < ctx.active.length) {
        for (const p of losers) {
          ctx.eliminate(p)
          out.push(p.username)
        }
      }
    }
    return { gamemode: 'best_score', eliminated: out }
  },
}
