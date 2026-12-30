'use client'

import { useState } from 'react'
import { Screen } from '@/components/redesign/Screen'
import { useDialog } from '@/components/redesign/useDialog'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import FloorPlanMap from '../FloorPlanMap'
import PanoramaViewer from '../PanoramaViewer'
import { viewerPanoramaUrl } from '../panoramaVariant'
import { PlaceTape, RoundCount } from '../screen/RoundHud'
import { missLong, points } from '../screen/words'
import type { RoundResult } from '../useGameStore'

/** A round of the finished game once more, without its handicaps: the photo, the pin, the real spot. It lies over the summary, and Escape goes back to it. */
export function LookBack({ rounds, at, onPick, onClose }: { rounds: RoundResult[]; at: number; onPick: (at: number) => void; onClose: () => void }) {
  const { phone, width, height } = useLayout()
  const ref = useDialog(onClose)
  /** the round whose photo did not come */
  const [lost, setLost] = useState<number | null>(null)
  const r = rounds[at]
  const step = (by: -1 | 1, name: string) => {
    const there = Boolean(rounds[at + by])
    return <button type="button" className={`flr k wp2-step ${by < 0 ? 'wp2-prev' : ''} ${there ? '' : 'wp2-no'}`} aria-label={name} aria-disabled={!there} data-sfx={there ? undefined : 'none'} onClick={() => there && onPick(at + by)}><span aria-hidden className="ic" /></button>
  }
  return (
    <Screen
      cls="gm m-solo wp2-round"
      wall={false}
      still
      behind={<><div className="wp2-pano">{r.imageUrl && lost !== r.roundNumber && <PanoramaViewer key={r.roundNumber} panoramaPath={viewerPanoramaUrl(r.imageUrl)} onError={() => setLost(r.roundNumber)} />}</div><div aria-hidden className="vig" /></>}
    >
      <div ref={ref} className="wp2-hud" role="dialog" aria-modal="true" aria-label={`Runda ${r.roundNumber} jeszcze raz`} style={{ width, height }}>
        <button type="button" className="hx" aria-label="Wróć do wyniku" data-sfx="close" onClick={onClose}><span aria-hidden className="ic i-cross" /></button>
        <RoundCount phone={phone} round={r.roundNumber} total={rounds.length} rounds={rounds} again />
        {r.correctName && <div className="wp2-after"><PlaceTape name={r.correctName} /></div>}
        <FloorPlanMap
          key={r.roundNumber}
          presentation="sheet"
          open
          onGuess={() => {}}
          hasGuessed
          result={r.correctName ? r : null}
          hotkeys={false}
          footer={(
            <div className="mapfoot">
              <div className="gg-grow gotpts">
                <span className="sr-only">{points(r.score)}. </span>
                <span className="wp2-pts"><WordArt text={`+${r.score}`} max={phone ? 44 : 50} tones={[r.score >= 400 ? 'c2' : 'c1']} enter="" className="sm" /></span>
                <p>{missLong(r)}</p>
              </div>
              {rounds.length > 1 && <span className="wp2-steps">{step(-1, 'Poprzednia runda')}{step(1, 'Następna runda')}</span>}
            </div>
          )}
        />
      </div>
    </Screen>
  )
}
