import { blitzFactor, duelMultiplier, formatFactor, formatMultiplier, modeRules } from '@/lib/versusModes'
import { hpThreshold, type RoomState, type VersusPlayer } from '@/lib/versusTypes'

/** The one line under "RUNDA 3/10": what decides this round. */
export function ruleLine({ room, gamemode, round, me, left, shot }: { room: RoomState | null; gamemode: string; round: number; me: VersusPlayer | undefined; left: number | null; shot: boolean }): string {
  const rules = modeRules(gamemode)
  if (me?.eliminated) return 'Oglądasz jako widz'
  switch (rules.key) {
    case 'health_loss':
      return `Próg rundy: ${hpThreshold(round)} pkt`
    case 'duel':
      return `Pojedynek · obrażenia ×${formatMultiplier(duelMultiplier(round))}`
    case 'blitz': {
      const secs = room?.settings?.timePerRound ?? 0
      return left !== null && secs > 0 && !shot ? `Blitz · tempo ×${formatFactor(blitzFactor(left * 1000, secs * 1000))}` : 'Blitz · liczy się tempo'
    }
    case 'best_score':
      return 'Najsłabszy wynik odpada'
    case 'sudden_death':
      return 'Złe piętro = odpadasz'
    case 'class_teams':
      return me?.team ? `Grasz za ${me.team}` : rules.label
    case 'coop':
      return rules.label
    default:
      return `Klasyk${room?.kind === 'quick' || room?.kind === 'bot' ? ' 1v1' : ''} · suma punktów`
  }
}
