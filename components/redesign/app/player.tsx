'use client'

import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { create } from 'zustand'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { xpProgress } from '@/lib/levelUtils'
import { faceOf } from '@/lib/redesign/faces'
import type { ShellPlayer, ShellSeason } from '@/lib/shellTypes'
import type { IslandUser } from '../Island'

const Player = createContext<{ player: ShellPlayer | null; season: ShellSeason | null } | null>(null)

/** How often the number on the avatar is asked for while the page is being looked at. */
const NEWS_EVERY = 60_000
const useNewsStore = create<{ unread: number | null }>(() => ({ unread: null }))

/** After reading or clearing notifications: the number on the avatar changes at once. */
export const setNews = (unread: number) => useNewsStore.setState({ unread: Math.max(0, unread) })

async function askNews() {
  try {
    const r = await fetch('/api/notifications?count=1', { cache: 'no-store' })
    if (!r.ok) return
    const data = (await r.json()) as { unreadCount?: unknown }
    if (typeof data.unreadCount === 'number') setNews(data.unreadCount)
  } catch {
    // offline: the old number stays
  }
}

export function PlayerProvider({ player, season, children }: { player: ShellPlayer | null; season: ShellSeason | null; children: ReactNode }) {
  const value = useMemo(() => ({ player, season }), [player, season])
  const id = player?.id
  useEffect(() => {
    if (!id) return
    const ask = () => {
      if (document.visibilityState === 'visible') void askNews()
    }
    const timer = window.setInterval(ask, NEWS_EVERY)
    document.addEventListener('visibilitychange', ask)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', ask)
      useNewsStore.setState({ unread: null })
    }
  }, [id])
  return <Player.Provider value={value}>{children}</Player.Provider>
}

function usePlayerContext() {
  const value = useContext(Player)
  if (!value) throw new Error('usePlayer() needs <AppShell> above it')
  return value
}

/** The signed-in player, or null for a guest. Coins, gems, level and streak are in useAppState(). */
export const usePlayer = () => usePlayerContext().player

/** The season that is on, or null when there is none. */
export const useSeason = () => usePlayerContext().season

/** Unread notifications, live. */
export function useNews(): number {
  const live = useNewsStore((s) => s.unread)
  const player = usePlayer()
  return live ?? player?.unread ?? 0
}

/** What the island on top shows, or null for a guest. */
export function useIslandUser(): IslandUser | null {
  const player = usePlayer()
  const news = useNews()
  const { coins, gems, level, experience } = useAppState()
  if (!player) return null
  return {
    name: player.displayName,
    // without a picture of their own it is the sticker of their nick, not of the name they show: the same one as everywhere else
    avatarUrl: faceOf(player.avatarUrl, player.username),
    frame: player.cosmetics.frameEffect,
    level,
    progress: xpProgress(level, experience).pct,
    coins,
    gems,
    news,
  }
}
