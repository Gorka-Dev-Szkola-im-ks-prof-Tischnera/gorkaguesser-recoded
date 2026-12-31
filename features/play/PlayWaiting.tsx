'use client'

import { useSyncExternalStore } from 'react'
import { AppIsland } from '@/components/redesign/app/AppIsland'
import { usePlayer } from '@/components/redesign/app/player'
import { Screen } from '@/components/redesign/Screen'
import { useLayout } from '@/components/redesign/useLayout'
import { DeskRail, Go, PhoneDock } from './Bar'
import { MODE_COOKIE, MODES, readMode } from './modes'
import { PlayWall } from './PlayWall'

const never = () => () => {}
const picked = () => new RegExp(`(?:^|; )${MODE_COOKIE}=(\\w+)`).exec(document.cookie)?.[1] ?? ''

/**
 * What stands there while the play screen is fetched: its wall in the colours of the mode picked last, the bar on top and the way to the
 * other pages, so nothing jumps when the rest comes. GRAJ is only a picture yet: two quick taps on the dock of another page must not start a
 * game. In the first HTML only the browser knows the mode, and the page is plain purple until it has said.
 */
export function PlayWaiting() {
  const guest = !usePlayer()
  const { phone } = useLayout()
  const cookie = useSyncExternalStore(never, picked, () => null)
  const id = readMode(cookie ?? undefined, guest)
  const known = cookie !== null
  const go = (
    <div inert style={{ display: 'contents' }}>
      <Go phone word={guest && id === 'versus' ? 'DOŁĄCZ' : 'GRAJ'} short={MODES.find((m) => m.id === id)?.short ?? ''} label="Graj" onPlay={() => {}} />
    </div>
  )
  return (
    <main id="tresc" tabIndex={-1}>
      <Screen cls={`${phone ? 's-play-ph' : 's-play-dt'} m-${id} ${guest ? 'pl-guest' : ''}`} wall={known && <PlayWall tint={id} guest={guest} />}>
        <p className="sr-only" role="status">Wczytuję</p>
        {known && <AppIsland />}
        {known && (phone ? <PhoneDock guest={guest}>{go}</PhoneDock> : <DeskRail guest={guest} />)}
      </Screen>
    </main>
  )
}
