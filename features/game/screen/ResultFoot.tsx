'use client'

import { useEffect, useRef } from 'react'
import { Btn } from '@/components/redesign/ui'
import { WordArt } from '@/components/redesign/WordArt'
import type { RoundResult } from '../useGameStore'
import { missLong, points } from './words'

/** A second click of a double click on "Zgadnij" lands on this button, which stands in the same place. It must not skip the result. */
const NOT_YET_MS = 450

/** What the guess was worth, in the foot of the map, and the way on. The keyboard lands on the button. */
export function ResultFoot({ phone, result, last, busy, onNext }: { phone: boolean; result: RoundResult; last: boolean; busy: boolean; onNext: () => void }) {
  const foot = useRef<HTMLDivElement>(null)
  const since = useRef(0)
  useEffect(() => {
    since.current = performance.now()
    foot.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [])
  return (
    <div ref={foot} className="mapfoot">
      <div className="gg-grow gotpts" role="status">
        <span className="sr-only">{points(result.score)}. </span>
        <span className="wp2-pts"><WordArt text={result.lost ? '?' : `+${result.score}`} max={phone ? 44 : 50} tones={[result.score >= 400 ? 'c2' : 'c1']} step={50} className="sm" /></span>
        <p>{missLong(result)}</p>
      </div>
      <Btn tone="y" off={busy} aria-busy={busy || undefined} aria-keyshortcuts="Space" onClick={() => !busy && performance.now() - since.current > NOT_YET_MS && onNext()}>
        {busy ? 'Chwila' : last ? 'Koniec gry' : 'Dalej'}{!phone && <span aria-hidden className="kc wp2-kc">SPACJA</span>}
      </Btn>
    </div>
  )
}
