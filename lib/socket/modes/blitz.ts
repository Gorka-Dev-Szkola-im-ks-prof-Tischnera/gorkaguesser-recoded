import { blitzFactor } from '@/lib/versusModes'
import { baseMode } from './shared'
import type { GameMode } from './types'

/**
 * Blitz: 20-second rounds, and the round score is multiplied by
 * 0.5 + 0.5 × (time left / round length). The time is the server's: from
 * `room.roundStartedAt` (set by startRound) to the guess's `submittedAt`
 * (set by applyGuess on arrival), so a client clock cannot buy speed.
 */
export const blitzMode: GameMode = {
  ...baseMode('blitz'),
  scoreRound: (base, player, room) => {
    const roundMs = room.settings.timePerRound * 1000
    if (!player.guess || room.roundStartedAt === undefined || roundMs <= 0) return { score: base }
    const used = Math.max(0, player.guess.submittedAt - room.roundStartedAt)
    const timeFactor = blitzFactor(roundMs - used, roundMs)
    return { score: Math.round(base * timeFactor), timeFactor }
  },
  applyRoundOutcome: (ctx) => ({
    gamemode: 'blitz',
    blitz: { roundSeconds: ctx.room.settings.timePerRound },
  }),
}
