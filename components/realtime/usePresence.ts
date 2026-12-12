'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { OnlineListPayload, PresenceEntry } from '@/lib/socket/realtimeContract'
import { emitWithAck } from './realtimeSocket'
import { realtimeActions, useRealtimeStore } from './realtimeStore'

/** Non-friends are not pushed: their status is asked again this often while the tab is visible. */
const QUERY_EVERY_MS = 60_000
/** The open list refetches on a change, at most this often. */
const LIST_MIN_GAP_MS = 4000
/** And on its own while open, for strangers who came and went. */
const LIST_EVERY_MS = 30_000

const OFFLINE: Omit<PresenceEntry, 'userId'> = { status: 'offline', since: 0, room: null }

/**
 * The status of these players, as this viewer may see it: hidden players,
 * blocks and anyone gone read 'offline'. Friends' changes arrive pushed; the
 * rest is asked once on mount and every minute while the tab is visible.
 * Up to 100 ids. Signed out (no RealtimeProvider) everyone reads offline and
 * no socket is opened.
 *
 *   const presence = usePresence(friends.map((f) => f.id))
 *   presence.get(id)?.status  // 'online' | 'lobby' | 'game' | 'offline'
 */
export function usePresence(userIds: readonly number[]): ReadonlyMap<number, PresenceEntry> {
  const enabled = useRealtimeStore((s) => s.enabled)
  const connected = useRealtimeStore((s) => s.connected)
  const all = useRealtimeStore((s) => s.presence)
  const key = useMemo(
    () => [...new Set(userIds.filter((id) => Number.isInteger(id) && id > 0))].sort((a, b) => a - b).slice(0, 100).join(','),
    [userIds],
  )

  useEffect(() => {
    if (!enabled || !connected || key === '') return
    const ids = key.split(',').map(Number)
    let alive = true
    const ask = () => {
      if (document.visibilityState !== 'visible') return
      void emitWithAck('presence:query', { userIds: ids }).then((res) => {
        if (alive && res) realtimeActions.storePresence(res)
      })
    }
    ask()
    const timer = setInterval(ask, QUERY_EVERY_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [enabled, connected, key])

  return useMemo(() => {
    const out = new Map<number, PresenceEntry>()
    if (key === '') return out
    for (const id of key.split(',').map(Number)) out.set(id, all.get(id) ?? { userId: id, ...OFFLINE })
    return out
  }, [all, key])
}

/** The public online count (the HUD's "● N"); null before the first number (or signed out). */
export function useOnlineCount(): number | null {
  return useRealtimeStore((s) => (s.enabled ? s.count : null))
}

export interface OnlineListState {
  data: OnlineListPayload | null
  loading: boolean
  /** The last fetch failed (offline, refused). The old data, if any, stays. */
  failed: boolean
  refresh: () => void
}

/**
 * The online list while `active` (a sheet is open, a page shows it): fetched
 * on open, again when a friend's status changes or the socket reconnects
 * (throttled), and every 30 s for everyone else.
 */
export function useOnlineList(active: boolean, opts: { recent?: boolean } = {}): OnlineListState {
  const enabled = useRealtimeStore((s) => s.enabled)
  const connected = useRealtimeStore((s) => s.connected)
  const version = useRealtimeStore((s) => s.listVersion)
  const [data, setData] = useState<OnlineListPayload | null>(null)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [tick, setTick] = useState(0)
  const lastAt = useRef(0)
  const recent = opts.recent === true

  const refresh = useCallback(() => setTick((t) => t + 1), [])

  useEffect(() => {
    if (!active || !enabled || !connected) return
    let alive = true
    const wait = Math.max(0, lastAt.current + LIST_MIN_GAP_MS - Date.now())
    const timer = setTimeout(() => {
      lastAt.current = Date.now()
      setLoading(true)
      void emitWithAck('presence:list', { recent }).then((res) => {
        if (!alive) return
        setLoading(false)
        if (res) {
          setData(res)
          setFailed(false)
          realtimeActions.setCount(res.count)
        } else {
          setFailed(true)
        }
      })
    }, wait)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [active, enabled, connected, version, tick, recent])

  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') setTick((t) => t + 1)
    }, LIST_EVERY_MS)
    return () => clearInterval(timer)
  }, [active])

  return { data, loading: loading && data === null, failed: failed || (active && enabled && !connected), refresh }
}
