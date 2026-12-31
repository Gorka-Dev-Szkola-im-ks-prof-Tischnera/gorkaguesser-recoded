import type { PlayerRoundResult, RoomState, VersusPlayer } from '@/lib/versusTypes'

export type Seat = VersusPlayer

/** The colours of the pins on the plan: you first, then the others in the order of the table. */
const PIN_COLORS = ['#8fd41f', '#22c9e0', '#ff3d9a', '#ff6b1a', '#c9a6ff', '#fff8ec', '#ffb21a', '#8fe6f5']
export const MY_COLOR = '#ffd02e'
export const pinColor = (place: number) => PIN_COLORS[place % PIN_COLORS.length]

/** Numbers as the boards write them: a thin gap between the thousands. */
export const points = (n: number) => Math.round(n).toLocaleString('pl-PL', { useGrouping: 'always' })

/** Seconds as a clock: 1:05. */
export const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`

/** Who is ahead: the ones still playing first, by HP where the mode counts it, then by points. */
export const bySeat = (hp: boolean) => (a: Seat, b: Seat) => Number(a.eliminated) - Number(b.eliminated) || (hp ? b.hp - a.hp : 0) || b.score - a.score

/**
 * Has each of these shot already? Null when the server does not say (nobody carries the flag, or the room is still the one of the round
 * before): the screen then speaks only about you.
 */
export function whoShot(room: RoomState | null, round: number, me: string, mine: boolean): Map<string, boolean> | null {
  if (!room || room.currentRound !== round) return null
  const seats = room.players as Seat[]
  if (!seats.some((p) => typeof p.guessed === 'boolean')) return null
  return new Map(seats.filter((p) => !p.eliminated).map((p) => [p.username, p.username === me ? mine : p.guessed === true]))
}

/** Out of the game before this round began: they only watched it. */
export const wasOut = (r: PlayerRoundResult) => r.eliminated && !r.eliminatedNow

/** The table of a round: whoever only watched it last, then by its points, then by the sum. */
export const sortRows = (rows: readonly PlayerRoundResult[]) =>
  [...rows].sort((a, b) => Number(wasOut(a)) - Number(wasOut(b)) || b.score - a.score || b.totalScore - a.totalScore)
