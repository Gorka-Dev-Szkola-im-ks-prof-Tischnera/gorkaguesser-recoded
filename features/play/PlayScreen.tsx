'use client'

import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { useConsent } from '@/components/CookieConsent'
import { useOnlineCount } from '@/components/realtime/usePresence'
import { AppIsland } from '@/components/redesign/app/AppIsland'
import { Screen } from '@/components/redesign/Screen'
import { useLayout } from '@/components/redesign/useLayout'
import { useChestStore } from '@/features/chests/chestStore'
import { savedGame } from '@/features/game/savedGame'
import { isRemembered, pickSettings, settingsLine } from '@/features/game/settings/soloSettings'
import type { GameSnapshot } from '@/features/game/useGameStore'
import { useVersusSession } from '@/features/versus/versusSocket'
import { DeskDock, DeskRail, Go, PhoneDock } from './Bar'
import { useDayPopups } from './dayPopups'
import { DayPopups } from './DayPopups'
import type { PlayData } from './loadPlay'
import { Moment } from './Moment'
import { MODES, type Mode, type ModeId } from './modes'
import { Notice, useNotice } from './Notice'
import { PlayWall } from './PlayWall'
import { DeskStage, PhoneStage } from './Stage'
import { ClassStrip, StatsRail, Today } from './Today'
import { useFirst } from './useFirst'
import { usePlay } from './usePlay'
import { useWelcome, WelcomeCards } from './WelcomeCards'

const SoloSettingsSheet = dynamic(() => import('@/features/game/settings/SoloSettingsSheet').then((m) => m.SoloSettingsSheet))

/** The copy of the page this tab showed last, and when it was left. */
let left: { at: number; when: number } | null = null
const OLD_MS = 5 * 60_000

/** The browser's Back brings an old copy of the page, and a tab can stay open since yesterday. Both ask for a new one, so the chest and the puzzle are today's. */
function useFresh(at: number) {
  const router = useRouter()
  useEffect(() => {
    let read = performance.now()
    if (left?.at === at && read - left.when > 1000) router.refresh()
    const back = () => {
      if (document.visibilityState !== 'visible' || performance.now() - read < OLD_MS) return
      read = performance.now()
      router.refresh()
    }
    document.addEventListener('visibilitychange', back)
    return () => {
      document.removeEventListener('visibilitychange', back)
      left = { at, when: performance.now() }
    }
  }, [at, router])
}

const never = () => () => {}

/** A solo game somebody walked out of in the middle: GRAJ goes back to it, so there is nothing to set. */
const inTheMiddle = () => (savedGame<GameSnapshot>('solo')?.phase ?? 'finished') !== 'finished'

/** The strip of tape says what is true today, not only what the mode is about. */
function useTape(mode: Mode, data: PlayData): string {
  const online = useOnlineCount()
  // Read again with every render, so it is right as soon as the settings close. The server does not know them.
  const solo = useSyncExternalStore(never, settingsLine, () => null)
  if (mode.id === 'solo') return solo ?? mode.blurb
  if (mode.id === 'versus' && online !== null && online > 1) return `Na żywo · online: ${online}`
  if (mode.id === 'puzzle') {
    if (data.puzzle === 'none') return 'Dzisiejsze jeszcze się układa'
    if (data.puzzle === 'started') return 'Zaczęte · dokończ je dziś'
    if (data.puzzle === 'solved') return `Ułożone · nowe o ${data.newDay}`
    if (data.puzzle === 'played') return `Już grane · nowe o ${data.newDay}`
  }
  return mode.blurb
}

/**
 * `/home` for a player: pick a mode, press GRAJ. Around it whatever waits today. Only one thing at a time asks for attention: the cards after
 * an update, then what the player has not done yet, then the pop-ups of the day, and those only when nothing else is going on.
 */
export function PlayScreen({ data, start, hint, linked }: {
  data: PlayData
  start: ModeId
  /** nobody has changed the mode in this browser yet */
  hint: boolean
  /** this tab has just been to GorkaAPI to link the account */
  linked: boolean
}) {
  const { phone, scale, height } = useLayout()
  /** the settings of a solo game: opened by themselves, or on the way into a game */
  const [setting, setSetting] = useState<'own' | 'game' | null>(null)
  const play = usePlay({
    modes: MODES,
    start,
    hold: (mode) => {
      if (mode.id !== 'solo' || isRemembered() || inTheMiddle()) return false
      setSetting('game')
      return true
    },
  })
  const tape = useTape(play.mode, data)
  const onSettings = play.mode.id === 'solo' ? () => setSetting('own') : undefined
  const first = useFirst()
  const inRoom = useVersusSession((s) => s.inRoom)
  const chest = useChestStore((s) => s.busy || s.phase !== 'idle')
  // the bar about cookies lies over the buttons of every card
  const asked = useConsent() !== null
  const { welcome, over, close: closeWelcome } = useWelcome(data.welcome, asked)
  const notice = useNotice(data.school, linked)
  useFresh(data.at)

  const busy = play.phase !== 'idle'
  const { popups, close: closePopups } = useDayPopups(asked && over && !busy && !setting && !inRoom && !chest && !notice.id && !notice.linked)
  const fresh = play.mode.id === 'puzzle' && data.puzzle === 'fresh'
  const go = <Go phone={phone} word="GRAJ" short={play.mode.short} label={`Graj: ${play.mode.name}`} onPlay={play.play} />
  return (
    <main id="tresc" tabIndex={-1}>
      <Screen
        cls={`${phone ? 's-play-ph' : 's-play-dt'} m-${play.mode.id} ${first ? 'pl-first' : ''} ${inRoom ? 'pl-room' : ''}`}
        wall={<PlayWall tint={play.mode.id} guest={false} />}
        still={busy}
        style={typeof scale === 'number' ? ({ '--pl-h': height } as CSSProperties) : undefined}
        overlay={
          <>
            <Moment play={play} phone={phone} tape={tape} />
            {welcome && <WelcomeCards year={welcome.year} onClose={closeWelcome} />}
            {popups.length > 0 && !busy && <DayPopups popups={popups} onClose={closePopups} />}
            {setting && <SoloSettingsSheet open onClose={() => setSetting(null)} onPlay={setting === 'game' ? (next) => { pickSettings(next); setSetting(null); play.start() } : undefined} />}
          </>
        }
      >
        <div inert={busy} style={{ display: 'contents' }}>
          <h1 className="sr-only">Graj</h1>
          <AppIsland />
          {over && !inRoom && <Notice notice={notice} back={linked} />}
          {phone ? (
            <>
              <PhoneStage play={play} guest={false} tape={tape} fresh={fresh} onSettings={onSettings} hint={hint} />
              {!inRoom && <ClassStrip data={data} phone />}
              <Today data={data} phone />
              <PhoneDock guest={false} reward={data.pass.reward}>{go}</PhoneDock>
            </>
          ) : (
            <>
              <DeskRail guest={false} reward={data.pass.reward} />
              <DeskStage play={play} guest={false} tape={tape} fresh={fresh} onSettings={onSettings}>
                <DeskDock space={play.cap === 'space'}><Today data={data} phone={false} />{go}</DeskDock>
              </DeskStage>
              <StatsRail data={data} />
              <ClassStrip data={data} phone={false} />
            </>
          )}
        </div>
      </Screen>
    </main>
  )
}
