import type { TeamStanding } from '@/lib/versusTypes'
import type { PlayerState, RoomData } from '../types'
import { baseMode, compareStanding, defaultGameOver, seatCapBlocker } from './shared'
import type { GameMode } from './types'

/**
 * Klasa na klasę: every seat plays for a school class. Each round a class
 * scores the average of its members' round scores (a member who did not
 * guess counts as 0), and the class with the bigger sum of averages wins.
 * Averages, not sums, so a class of five does not beat a class of two just
 * by turning up.
 *
 * A seat's class comes from the account (GorkaAPI's class, else the class
 * clan) and is then locked; anyone without one picks it in the lobby
 * (`set_team`). Members of the winning class win; a tie at the top has no
 * winner.
 */

const base = baseMode('class_teams')

/** Classes with at least one seat, from the seats' `team`. */
function teamsOf(room: RoomData): Map<string, PlayerState[]> {
  const teams = new Map<string, PlayerState[]>()
  for (const p of room.players.values()) {
    if (p.bot || !p.team) continue
    const list = teams.get(p.team)
    if (list) list.push(p)
    else teams.set(p.team, [p])
  }
  return teams
}

function totals(room: RoomData): Map<string, number> {
  if (!room.modeState.teamTotals) room.modeState.teamTotals = new Map()
  return room.modeState.teamTotals
}

/** Every class, best total first; equal totals share a rank. */
export function teamStandings(room: RoomData, roundScores?: Map<string, number>): TeamStanding[] {
  const sums = totals(room)
  const members = teamsOf(room)
  const names = new Set<string>([...sums.keys(), ...members.keys()])
  const rows = Array.from(names, (team) => ({
    team,
    total: sums.get(team) ?? 0,
    members: members.get(team)?.length ?? 0,
    ...(roundScores?.has(team) ? { roundScore: roundScores.get(team) } : {}),
  }))
  rows.sort((a, b) => b.total - a.total || a.team.localeCompare(b.team))
  return rows.map((row) => ({ ...row, rank: 1 + rows.filter((r) => r.total > row.total).length }))
}

export const classTeamsMode: GameMode = {
  ...base,
  startBlocker: (room) => {
    const cap = seatCapBlocker(room)
    if (cap) return cap
    const humans = Array.from(room.players.values()).filter((p) => !p.bot)
    if (humans.some((p) => !p.team)) return 'Każdy musi wybrać klasę.'
    if (teamsOf(room).size < 2) return 'Potrzeba co najmniej dwóch klas.'
    return null
  },
  beginMatch: (room) => {
    room.modeState.teamTotals = new Map(Array.from(teamsOf(room).keys(), (t) => [t, 0]))
  },
  applyRoundOutcome: (ctx) => {
    const sums = totals(ctx.room)
    const roundScores = new Map<string, number>()
    const byTeam = new Map<string, number[]>()
    for (const p of ctx.active) {
      if (p.bot || !p.team) continue
      const score = ctx.scored.get(p.username)?.score ?? 0
      const list = byTeam.get(p.team)
      if (list) list.push(score)
      else byTeam.set(p.team, [score])
    }
    for (const [team, scores] of byTeam) {
      const avg = Math.round(scores.reduce((s, v) => s + v, 0) / scores.length)
      roundScores.set(team, avg)
      sums.set(team, (sums.get(team) ?? 0) + avg)
    }
    for (const p of ctx.active) if (p.team) ctx.note(p, { team: p.team })
    return { gamemode: 'class_teams', teams: teamStandings(ctx.room, roundScores) }
  },
  // A class whose last member left cannot be beaten any more: stop there.
  isGameOver: (room, round) => defaultGameOver(room, round) || teamsOf(room).size < 2,
  rank: (a, b, room) => {
    const sums = totals(room)
    const ta = a.team ? sums.get(a.team) ?? 0 : -1
    const tb = b.team ? sums.get(b.team) ?? 0 : -1
    if (ta !== tb) return tb - ta
    // Same class (or a tie between classes): the class name keeps a class
    // together on the podium, then the better player first.
    if (a.team !== b.team) return (a.team ?? '').localeCompare(b.team ?? '')
    return compareStanding(a, b)
  },
  finalOutcome: (room, sorted) => {
    const teams = teamStandings(room)
    // A class whose members all left forfeits: the win goes to the best
    // class still at the table. Equal best totals are a draw, no winner.
    const present = teams.filter((t) => t.members > 0)
    const best = present.length > 0 ? Math.max(...present.map((t) => t.total)) : 0
    const top = present.filter((t) => t.total === best)
    const winningTeam = top.length === 1 ? top[0].team : null
    const winners = new Set(sorted.filter((p) => !p.bot && winningTeam !== null && p.team === winningTeam))
    return {
      winners,
      ladderWinners: winners,
      summary: {
        gamemode: 'class_teams',
        winners: Array.from(winners, (p) => p.username),
        teams,
      },
    }
  },
}

/** Teams still able to play, for startRound's "can the match go on". */
export function classTeamCount(room: RoomData): number {
  return teamsOf(room).size
}
