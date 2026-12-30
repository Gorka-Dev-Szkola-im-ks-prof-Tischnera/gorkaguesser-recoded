import type { BotSettlement, PodiumEntry } from '@/features/versus/versusTypes'
import { plural } from '@/lib/mapCoverage'
import { modeRules } from '@/lib/versusModes'
import type { Gamemode, MatchSummary } from '@/lib/versusTypes'
import { nameOf } from '../lobby/people'
import { points } from './seats'

interface Outcome {
  mood: 'win' | 'place' | 'lose'
  /** the big word */
  word: string
  /** the strip under it: the mode and what decided it */
  line: string
}

/** The mode of the match and what decided it, seen from your seat. The order is the server's (`rank`), never counted again here. */
export function outcome({ order, me, summary, gamemode, bot }: {
  /** by rank */
  order: readonly PodiumEntry[]
  me: PodiumEntry | undefined
  summary: MatchSummary | null
  gamemode: Gamemode
  /** the settled match against a bot: the only one that can end in a draw between two */
  bot: BotSettlement | null
}): Outcome {
  const rules = modeRules(gamemode)
  // The dot never starts a line: the space before it does not break.
  const say = (fact: string) => `${rules.label}\u00a0· ${fact}`
  const won = me ? me.won ?? me.rank === 1 : false
  const ended = (fact: string): Outcome =>
    won ? { mood: 'win', word: 'WYGRANA!', line: say(fact) } : { mood: 'lose', word: 'PRZEGRANA', line: say(fact) }

  const coop = summary?.coop
  if (coop) {
    return ended(coop.won ? `${coop.botName} pokonany` : coop.teamTotal === coop.botTotal ? `remis, a remis wygrywa ${coop.botName}` : `${coop.botName} tym razem lepszy`)
  }
  if (summary?.teams) {
    if (!summary.winners.length) return { mood: 'place', word: 'REMIS KLAS', line: say('nikt nie bierze bonusu') }
    const best = summary.teams.filter((t) => t.rank === 1).map((t) => t.team).join(', ')
    return ended(`wygrywa ${won ? 'twoja ' : ''}${best}`)
  }

  const winner = order[0]
  const other = order.find((p) => p.username !== me?.username)
  if (bot?.result === 'draw' && me && other) return { mood: 'place', word: 'REMIS', line: say(`${points(me.totalScore)} do ${points(other.totalScore)}`) }
  if (!me || !winner) return { mood: 'place', word: 'KONIEC MECZU', line: winner ? say(`wygrywa ${nameOf(winner)}`) : rules.label }
  if (won && rules.hp && me.hp) return ended(`zostało ci ${me.hp} HP`)
  // Everybody at 0 HP: the server puts the later knock-out first, then the better score.
  if (won && rules.hp && other) return ended(other.eliminatedAtRound === me.eliminatedAtRound ? 'padliście razem, ale jesteś wyżej' : 'trzymasz się najdłużej')
  if (order.length === 2 && other && !rules.hp) return ended(`${points(me.totalScore)} do ${points(other.totalScore)}`)
  if (won) return ended(`${points(me.totalScore)} ${plural(me.totalScore, 'punkt', 'punkty', 'punktów')}`)
  // Second or third of a full room stands on the podium: that is no defeat.
  if (me.rank <= 3 && order.length > 3) return { mood: 'place', word: `${me.rank}. MIEJSCE`, line: say(`wygrywa ${nameOf(winner)}`) }
  return ended(`wygrywa ${nameOf(winner)}`)
}
