'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { usePresence, useRealtimeStore } from '@/components/realtime'
import type { FriendEntry, FriendsPayload } from '@/lib/friendsShape'
import type { VisibleStatus } from '@/lib/socket/realtimeContract'
import { useGone } from '../later'

/** Whoever plays right now comes first. */
const ORDER: Record<VisibleStatus, number> = { game: 0, lobby: 1, online: 2, offline: 3 }

export interface Mate {
  friend: FriendEntry
  status: VisibleStatus
  /** the code of the room they sit in, when it is one that friends may see */
  room: string | null
}

/** The crew with what everybody does at the moment, the requests both ways and who is blocked. */
export function useFriends() {
  const [data, setData] = useState<FriendsPayload | null>(null)
  const [failed, setFailed] = useState(false)
  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/friends', { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      setData(await res.json())
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [])
  useEffect(() => {
    const first = setTimeout(load, 0)
    return () => clearTimeout(first)
  }, [load])

  const gone = useGone((s) => s.ids)
  const connected = useRealtimeStore((s) => s.connected)
  const live = usePresence(useMemo(() => (data?.friends ?? []).map((f) => f.id), [data]))
  const crew = useMemo<Mate[]>(() => {
    const look = (friend: FriendEntry) => {
      // the server's snapshot until the socket is up
      const now = connected ? live.get(friend.id) : undefined
      return now ? { friend, status: now.status, room: now.room ?? null } : { friend, status: friend.status, room: friend.room }
    }
    return (data?.friends ?? []).filter((f) => !gone.has(f.id)).map(look).sort((a, b) => ORDER[a.status] - ORDER[b.status])
  }, [data, live, connected, gone])

  return {
    ready: data !== null,
    failed: failed && !data,
    load,
    crew,
    incoming: useMemo(() => (data?.incoming ?? []).filter((p) => !gone.has(p.id)), [data, gone]),
    outgoing: useMemo(() => (data?.outgoing ?? []).filter((p) => !gone.has(p.id)), [data, gone]),
    blocked: data?.blocked ?? [],
  }
}
export type Friends = ReturnType<typeof useFriends>
