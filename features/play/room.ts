import { modeRules } from '@/lib/versusModes'

/** What GET /api/versus/room tells somebody without an account about a room, and what the server reads for the page of an invitation. */
export interface RoomFacts {
  code: string
  /** the name of the player who made it */
  host: string
  gamemode: string
  players: number
  maxPlayers: number
  /** as the table of rooms or the socket server calls it: `waiting` and `lobby` are the same */
  status: string
}

/** A Versus room as somebody with its code sees it from outside. */
export interface RoomLook {
  code: string
  host: string
  /** the name of its mode */
  mode: string
  players: number
  seats: number
  /** whether one more can sit down now */
  state: 'open' | 'full' | 'playing'
}

export function seenRoom({ code, host, gamemode, players, maxPlayers, status }: RoomFacts): RoomLook | null {
  if (status === 'finished') return null
  return { code, host, mode: modeRules(gamemode).label, players, seats: maxPlayers, state: status !== 'waiting' && status !== 'lobby' ? 'playing' : players >= maxPlayers ? 'full' : 'open' }
}

/** Codes are three random bytes in hex. */
export const CODE_LENGTH = 6
export const isRoomCode = (code: string) => /^[0-9A-F]{6}$/.test(code)

/**
 * What somebody typed or pasted, as a code. The whole address of an invitation gives its code, small letters grow, and the letters no code has
 * but a hand writes when it copies one from a wall (O, I, L) become the digits they are.
 */
export function readCode(text: string): string {
  const inLink = /(?:\/versus\/|[?&](?:join|kod|room)=)([0-9a-f]{6})\b/i.exec(text)
  return (inLink?.[1] ?? text).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-F]/g, '').slice(0, CODE_LENGTH)
}
