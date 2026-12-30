import { useMemo } from 'react'
import { useVersusSession } from '@/features/versus/versusSocket'
import { seatLimit } from '@/lib/versusModes'

export interface MyRoom {
  code: string
  /** the usernames of everybody in it: presence keeps the code of a private room to itself, so the room says it */
  inside: ReadonlySet<string>
  /** what the strip says under the code */
  note: string
  /** somebody can still be asked in */
  open: boolean
}

/** The Versus room the player sits in while looking at their friends. */
export function useMyRoom(): MyRoom | null {
  const code = useVersusSession((s) => (s.inRoom ? s.roomCode : null))
  const room = useVersusSession((s) => s.room)
  const connected = useVersusSession((s) => s.connected)
  return useMemo(() => {
    if (!code) return null
    const inside = new Set(room?.players.map((p) => p.username))
    if (!room || !connected) return { code, inside, note: 'Wracam do pokoju…', open: false }
    if (room.status !== 'lobby') return { code, inside, note: 'Gra trwa', open: false }
    const seats = seatLimit(room.settings)
    const full = inside.size >= seats
    const open = room.kind === 'custom' && !full
    return { code, inside, note: `${inside.size} z ${seats} osób${open ? ' · zaproś kogoś z ekipy' : full ? ' · pokój pełny' : ''}`, open }
  }, [code, room, connected])
}
