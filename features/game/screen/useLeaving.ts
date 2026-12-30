'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useEffectEvent, useRef } from 'react'

/** On the history entry a game puts on top of its page. It survives a reload, so the page knows which game it belongs to. */
const MARK = 'ggGame'

/** The game this history entry belongs to, or null on a fresh visit. */
export const gameOfEntry = (): string | null => (typeof window === 'undefined' ? null : ((window.history.state as Record<string, unknown> | null)?.[MARK] as string | undefined) ?? null)

/**
 * The ways out of a game that are not a button: Back, closing the tab, a reload.
 *
 * Back would lose a game without a word, so the game puts an entry of its own on the browser's history: the first Back only takes that one
 * off, and `onBack` decides. It returns true to stay (it has asked, or closed the map) and false to leave. Closing the tab gets the
 * browser's own question while `playing`; nothing else is allowed there.
 *
 * Returns the way to leave on purpose: it takes the entry off again, so Back from the next page does not start another game.
 */
export function useLeaving({ game, playing, home, onBack }: { /** null until there is one */ game: string | null; playing: boolean; home: string; onBack: () => boolean }) {
  const router = useRouter()
  const goal = useRef<string | null>(null)

  const back = useEffectEvent(() => {
    if (goal.current) router.replace(goal.current)
    else if (onBack()) window.history.pushState({ [MARK]: game }, '', window.location.href)
    else router.replace(home)
  })
  useEffect(() => {
    if (!game) return
    const own = gameOfEntry()
    // Another game on the same visit takes over the entry of the one before it.
    if (own === null) window.history.pushState({ [MARK]: game }, '', window.location.href)
    else if (own !== game) window.history.replaceState({ [MARK]: game }, '', window.location.href)
    const moved = () => {
      if (gameOfEntry() !== game) back()
    }
    window.addEventListener('popstate', moved)
    return () => window.removeEventListener('popstate', moved)
  }, [game])

  useEffect(() => {
    if (!playing) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [playing])

  return (href: string) => {
    goal.current = href
    if (gameOfEntry()) window.history.back()
    else router.replace(href)
  }
}
