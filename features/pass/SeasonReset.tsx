'use client'

import { useEffect, useRef, useState } from 'react'
import { usePlayer } from '@/components/redesign/app/player'
import { money } from '@/components/redesign/Island'
import { Btn } from '@/components/redesign/ui'
import { useAppState } from '@/features/app-state/AppStateProvider'
import type { SeasonCard } from '@/lib/apiTypes'
import { xpProgress } from '@/lib/levelUtils'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import { sfx } from '@/lib/redesign/sfx'
import { SEASON_TRACK_LENGTH } from '@/lib/seasonPass'

const RUN_MS = 1400

/**
 * What the end of a season does. A player can play it on their own numbers: those of the season run down to their start, the rest gets a
 * stamp. Nothing is changed. A guest has no numbers, so they see where everybody starts.
 */
export function SeasonReset({ live, things }: { live: SeasonCard | null; things: number }) {
  const player = usePlayer()
  const { level, experience, coins, gems } = useAppState()
  const [at, setAt] = useState(0)
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const play = () => {
    if (frame.current) return
    if (at >= 1) return setAt(0)
    if (prefersReducedMotion()) {
      setAt(1)
      return sfx.play('level')
    }
    sfx.play('ptime')
    const start = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / RUN_MS))
      setAt(p)
      frame.current = p < 1 ? requestAnimationFrame(step) : 0
      if (p >= 1) sfx.play('level')
    }
    frame.current = requestAnimationFrame(step)
  }

  const gone = player ? 1 - Math.pow(1 - at, 3) : 1
  const down = (from: number, to: number) => Math.round(from + (to - from) * gone)
  const zero: [string, string][] = [
    ['Poziom', String(down(level, 1))],
    ['XP do następnego', `${down(xpProgress(level, experience).pct, 0)}%`],
    ['Poziom karnetu', `${down(live?.mine?.passLevel ?? 1, 1)}/${live?.trackLength ?? SEASON_TRACK_LENGTH}`],
    ['Punkty w rankingu sezonu', money(down(live?.mine?.points ?? 0, 0))],
  ]
  const stays: [string, string][] = [
    ['Przedmioty', player ? money(things) : 'bez zmian'],
    ['Monety', player ? money(coins) : 'bez zmian'],
    ['Gemy', player ? money(gems) : 'bez zmian'],
    ['Znajomi i klasa', 'bez zmian'],
    ['Statystyki z całej gry', 'bez zmian'],
  ]
  return (
    <section aria-label="Co się dzieje na koniec sezonu">
      <div className="sec" style={{ alignItems: 'center' }}>
        <span className="stks"><h2 className="tp">Koniec sezonu</h2></span>
        {player && <Btn tone="k" small data-sfx={at >= 1 ? undefined : 'none'} onClick={play}>{at >= 1 ? 'Cofnij' : 'Pokaż reset'}</Btn>}
      </div>
      <div className="rst">
        <div className="rstc zero">
          <span className="rtape wp5-gone">Zeruje się</span>
          {zero.map(([name, value]) => <div key={name} className="rstr"><span className="gg-grow">{name}</span><b className={gone >= 1 ? 'zeroed' : undefined}>{value}</b></div>)}
        </div>
        <div className="rstc keep">
          <span className="rtape wp5-stays">Zostaje</span>
          {stays.map(([name, value]) => <div key={name} className="rstr"><span className="gg-grow">{name}</span><b>{value}</b></div>)}
          {player && at >= 1 && <span aria-hidden className="rstamp">ZOSTAJE</span>}
        </div>
      </div>
      <p className="hint">Nowy sezon zaczyna każdy od poziomu 1 i pustego karnetu. To, co zdobyłeś, jest Twoje na zawsze.</p>
    </section>
  )
}
