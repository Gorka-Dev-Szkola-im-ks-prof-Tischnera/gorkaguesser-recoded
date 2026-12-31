'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { AppDock, AppIsland } from '@/components/redesign/app/AppIsland'
import type { DockTab } from '@/components/redesign/Dock'
import { Screen } from '@/components/redesign/Screen'
import { Tape } from '@/components/redesign/ui'
import type { WallTint } from '@/lib/redesign/wall'

/** Pages with an island and a dock, by the first part of the address: the colour of their wall, and the tab that is on. */
const FRAMED: Record<string, [WallTint, DockTab?]> = {
  shop: ['shop', 'shop'],
  earn: ['shop'],
  'level-rewards': ['pass', 'pass'],
  sezony: ['pass', 'pass'],
  leaderboard: ['rank', 'rank'],
  znajomi: ['friends', 'friends'],
  klasy: ['friends'],
  search: ['friends'],
  profile: ['me'],
  contact: ['me'],
  'submit-location': ['pass'],
  versus: ['me'],
}
/** Full screens: only the wall, until they are there. */
const FULL: Record<string, WallTint> = { puzzle: 'puzzle', link: 'friends', versus: 'lobby' }

/** Most pages come sooner than this, and a word that flashes by would only make them feel slower. */
const SLOW_MS = 900

/**
 * What stands there while a page is fetched: its wall, with the island and the dock where they will be. The press is answered at once and
 * nothing jumps when the page arrives. Only a page that takes long says so.
 */
export function Waiting() {
  const [page, more] = usePathname().slice(1).split('/')
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS)
    return () => clearTimeout(timer)
  }, [])

  // a room by its code is a full screen, the list of rooms is not
  const frame = page === 'versus' && more ? undefined : FRAMED[page]
  return (
    <Screen cls="p-me" tint={frame?.[0] ?? FULL[page] ?? 'solo'}>
      {frame && <AppIsland />}
      <main id="tresc" tabIndex={-1} className="wp11-wait"><p role="status">{slow && <Tape>Wczytuję…</Tape>}</p></main>
      {frame && <AppDock active={frame[1]} />}
    </Screen>
  )
}
