'use client'

import { useEffect, useRef, useState } from 'react'
import { sfx } from '@/lib/redesign/sfx'
import { isRoomCode, readCode, seenRoom, type RoomFacts, type RoomLook } from './room'

/** `look`: being asked about. `none`: there is no such room. `unknown`: nobody here can tell, the page of the room will. */
export type RoomState = '' | 'look' | 'none' | 'unknown' | RoomLook

const isFacts = (x: unknown): x is RoomFacts => typeof x === 'object' && x !== null && 'host' in x && 'gamemode' in x && 'players' in x && 'maxPlayers' in x && 'status' in x

async function lookUp(code: string, signal: AbortSignal): Promise<RoomState> {
  try {
    const r = await fetch(`/api/versus/room?code=${code}`, { cache: 'no-store', signal })
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) return 'unknown'
    const { room } = (await r.json()) as { room?: unknown }
    if (room === null) return 'none'
    return isFacts(room) ? seenRoom(room) ?? 'none' : 'unknown'
  } catch {
    return 'unknown'
  }
}

/** The six characters of a room and what is behind them. A full code is looked up at once. */
export function useRoomCode(first: string, known: RoomLook | null | undefined) {
  const [code, setCode] = useState(first)
  const [room, setRoom] = useState<RoomState>(!first ? '' : known === undefined ? 'unknown' : known ?? 'none')
  const asking = useRef<AbortController | null>(null)
  useEffect(() => () => asking.current?.abort(), [])

  const type = (text: string) => {
    const next = readCode(text)
    if (next === code) return
    asking.current?.abort()
    setCode(next)
    if (!isRoomCode(next)) return setRoom('')
    setRoom('look')
    const mine = (asking.current = new AbortController())
    void lookUp(next, mine.signal).then((found) => {
      if (mine.signal.aborted) return
      setRoom(found)
      if (found !== 'unknown') sfx.play(typeof found === 'object' && found.state === 'open' ? 'friend' : 'nope')
    })
  }
  return { code, room, type }
}
