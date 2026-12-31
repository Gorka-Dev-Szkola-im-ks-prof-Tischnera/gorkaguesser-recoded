'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { setNews, useNews } from '@/components/redesign/app/player'
import { say } from '@/components/redesign/app/say'
import { sayThenSend } from '@/features/people/later'
import { call } from '@/features/profile/api'
import type { PlayerCard } from '@/lib/playerCosmetics'

export type Actor = Pick<PlayerCard, 'username' | 'displayName' | 'avatarUrl' | 'cosmetics'>

/** What GET /api/notifications answers with, the newest first. */
export interface NotificationItem {
  id: number
  type: string
  title: string
  body: string
  link: string | null
  read: boolean
  createdAt: string
  /** The player this is about (a friend request, a gift), with their look; null for a message from the game. */
  actorId: number | null
  actor: Actor | null
}

/** GET /api/notifications hands out no more than this. */
export const SHOWN = 50
const MINUTE = 60_000

interface State {
  list: NotificationItem[]
  /** the ones that were new when they were first seen here: they keep their place after they are read */
  fresh: ReadonlySet<number>
  /** "5 min temu" is counted from here */
  now: number
}

/** Everything up to this one has been cleared, whether or not the server knows it yet. It outlives the page, as "Cofnij" does. */
const useCleared = create<{ upTo: number }>(() => ({ upTo: 0 }))

/**
 * The player's notifications. The number on the avatar and this list go together: reading one lowers the number, and when the number
 * changes by itself (it is asked for once a minute, and when the player comes back to the tab) the list is read again.
 */
export function useNotifications() {
  const [state, setState] = useState<State | null>(null)
  const [error, setError] = useState<string | null>(null)
  const upTo = useCleared((s) => s.upTo)
  const news = useNews()
  /** the number that belongs to the list on the screen */
  const known = useRef<number | null>(null)
  const count = (unread: number) => {
    known.current = Math.max(0, unread)
    setNews(known.current)
  }

  const load = useCallback(async () => {
    const answer = await call<{ notifications: NotificationItem[]; unreadCount: number }>('GET', '/api/notifications')
    setError(answer.ok ? null : answer.error)
    if (!answer.ok) return
    const { notifications: list, unreadCount } = answer.data
    const cleared = useCleared.getState().upTo
    setState((was) => ({ list, now: Date.now(), fresh: new Set([...(was?.fresh ?? []), ...list.filter((n) => !n.read).map((n) => n.id)]) }))
    // the server still counts what has just been cleared
    known.current = cleared ? list.filter((n) => !n.read && n.id > cleared).length : unreadCount
    setNews(known.current)
  }, [])
  useEffect(() => {
    if (known.current !== news) void load()
  }, [news, load])
  useEffect(() => {
    const tick = setInterval(() => setState((s) => s && { ...s, now: Date.now() }), MINUTE)
    return () => clearInterval(tick)
  }, [])

  const mark = (which: (n: NotificationItem) => boolean) => setState((s) => s && { ...s, list: s.list.map((n) => (which(n) ? { ...n, read: true } : n)) })
  const read = (id: number) => {
    if (!state?.list.some((n) => n.id === id && !n.read)) return
    mark((n) => n.id === id)
    count(news - 1)
    void call('PUT', `/api/notifications/${id}`)
  }
  const readAll = async () => {
    mark(() => true)
    count(0)
    const answer = await call('POST', '/api/notifications/mark-all-read')
    if (answer.ok) return
    say(answer.error, { bad: true })
    void load()
  }

  const list = state?.list.filter((n) => n.id > upTo) ?? null
  const clear = () => {
    const newest = Math.max(...(list ?? []).map((n) => n.id))
    if (!list?.length) return
    const back = () => {
      useCleared.setState({ upTo })
      count(news)
    }
    useCleared.setState({ upTo: newest })
    count(0)
    sayThenSend('Wyczyszczono powiadomienia', {
      undo: back,
      send: async (leaving) => {
        const res = await fetch(`/api/notifications?upTo=${newest}`, { method: 'DELETE', keepalive: leaving }).catch(() => null)
        if (res?.ok) return
        back()
        say('Nie udało się wyczyścić powiadomień.', { bad: true })
      },
    })
  }

  return { list, fresh: state?.fresh, now: state?.now ?? 0, error, load, read, readAll, clear }
}
