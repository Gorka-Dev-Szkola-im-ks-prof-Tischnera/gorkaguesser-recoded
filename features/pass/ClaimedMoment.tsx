'use client'

import { useEffect } from 'react'
import { useKeys } from '@/components/redesign/app/useKeys'
import { Tape } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import { plural } from '@/lib/mapCoverage'

const STAYS_MS = 2400
/** Where each strip of paper flies, in degrees, and its colour. */
const SCRAPS: [number, string][] = [[15, '#ffd02e'], [62, '#fff8ec'], [110, '#22c9e0'], [158, '#ffd02e'], [205, '#fff8ec'], [250, '#8fd41f'], [298, '#ffd02e'], [340, '#fff8ec']]

/** "ODEBRANE!" over the page after everything that waited has come in at once. A press or a key ends it early. Goes into the page's `overlay`. */
export function ClaimedMoment({ count, onEnd }: { count: number; onEnd: () => void }) {
  const { phone } = useLayout()
  const burst = phone ? 600 : 900
  useKeys({ Escape: onEnd, Enter: onEnd, ' ': onEnd })
  useEffect(() => {
    const timer = setTimeout(onEnd, STAYS_MS)
    return () => clearTimeout(timer)
  }, [onEnd])

  return (
    <div className="ov" role="status" onClick={onEnd} style={{ zIndex: 80 }}>
      <div aria-hidden className="ovrays" />
      <div className="shake">
        <div aria-hidden className="burstw" style={{ width: burst, height: burst, margin: -burst / 2 }}><div className="burst" /></div>
        <div aria-hidden>{SCRAPS.map(([turn, colour]) => <span key={turn} className="fx" style={{ rotate: `${turn}deg`, background: colour }} />)}</div>
        <div style={{ position: 'relative', rotate: '-6deg' }}>
          <WordArt text="ODEBRANE!" max={phone ? 66 : 120} width={phone ? 340 : 640} tones={['c3', 'c0', 'c2', 'c0', 'c3', 'c2', 'c0']} step={40} delay={100} />
        </div>
        <div style={{ position: 'relative', marginTop: 22, rotate: '2deg' }}><Tape>{count} {plural(count, 'nagroda trafiła', 'nagrody trafiły', 'nagród trafiło')} do Ciebie</Tape></div>
      </div>
      <div aria-hidden className="flash" />
    </div>
  )
}
