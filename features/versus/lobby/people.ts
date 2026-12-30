import { calcCoinsBoost, calcGemsBoostFromRestriction, calcGemsBoostFromTime, calcXpBoost } from '@/lib/gameSettings'
import { modeGemBoost } from '@/lib/gems'
import { modeRules } from '@/lib/versusModes'
import type { RoomSettings, RoomState, VersusPlayer } from '@/lib/versusTypes'

export const nameOf = (p: Pick<VersusPlayer, 'username' | 'displayName'>) => p.displayName || p.username

/** Seats grouped by class, A to Z, then the ones without. */
export function groupByTeam(players: readonly VersusPlayer[]): { team: string | null; players: VersusPlayer[] }[] {
  const groups = new Map<string | null, VersusPlayer[]>()
  for (const p of players) groups.set(p.team ?? null, [...(groups.get(p.team ?? null) ?? []), p])
  return Array.from(groups, ([team, list]) => ({ team, players: list })).sort((a, b) => (a.team === null ? 1 : b.team === null ? -1 : a.team.localeCompare(b.team, 'pl')))
}

export interface LobbyState {
  /** everybody in the room, bots included: a bot is always ready */
  seated: number
  ready: number
  /** how many people have to come before anything can start */
  missing: number
  /** everybody is ready and nothing stands in the way: the last seconds */
  all: boolean
}

/** The start rules of lib/socket/lobbyStart.ts, as much of them as the lobby has to say out loud. */
export function lobbyState(room: RoomState): LobbyState {
  const { minPlayers } = modeRules(room.settings.gamemode)
  const seated = room.players.length
  const ready = room.players.filter((p) => p.ready).length
  const missing = Math.max(0, Math.max(2, minPlayers) - seated)
  return { seated, ready, missing, all: !missing && !room.startBlocker && ready === seated }
}

const percent = (n: number) => Math.round(n * 100)

/** What the match pays on top, in percent. XP grows with every person after the first (a bot is no crowd) and with the modifiers, coins with the modifiers, gems with the difficulty, the clock and the mode: lib/socket/matchFinish.ts counts the same way. */
export function bonuses(room: RoomState): { xp: number; coins: number; gems: number; /** only for whoever wins */ winners: number } {
  const { restriction, timePerRound, modifiers, gamemode } = room.settings
  const people = room.players.filter((p) => !p.isBot).length
  const mode = modeGemBoost(room.settings, true)
  const base = calcGemsBoostFromRestriction(restriction) + calcGemsBoostFromTime(timePerRound)
  const { gemBonusWinnersOnly } = modeRules(gamemode)
  return {
    xp: percent((1 + Math.max(0, people - 1) * 0.1) * (1 + calcXpBoost(modifiers)) - 1),
    coins: percent(calcCoinsBoost(modifiers)),
    gems: percent(base + (gemBonusWinnersOnly ? 0 : mode)),
    winners: gemBonusWinnersOnly ? percent(mode) : 0,
  }
}

/** The one more thing worth knowing about a mode before saying "ready". */
export function footnote(settings: RoomSettings): string | null {
  switch (settings.gamemode) {
    case 'duel': return 'Obrażenia liczą się razy 1 w rundach 1 do 3, potem mnożnik rośnie o 0,5 co dwie rundy.'
    case 'blitz': return 'Czas mierzy serwer od startu rundy, więc wolny internet nie pomaga ani nie szkodzi.'
    case 'class_teams': return 'Klasa przychodzi z konta, a kto jej nie ma, wybiera ją tutaj. Potrzeba co najmniej dwóch klas.'
    case 'sudden_death': return 'Jeśli w rundzie wszyscy pomylą piętro, nikt nie odpada.'
    case 'health_loss': return `Każdy zaczyna z ${settings.startHp} HP.`
    default: return null
  }
}
