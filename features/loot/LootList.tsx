'use client'

import type { Ref } from 'react'
import { Btn } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import { PrizeIcon } from './PrizeArt'
import type { Prize } from './prizes'

/** What stands on the paper besides the prizes. */
export interface ListText {
  tag: string
  word: string
  note: string
  /** what happens to the loot when it could not be paid out */
  kept: string
}

/** The paper at the end: everything that came in, on one list, with one button to take it. */
export function LootList({ prizes, text, busy, out, gone, error, missed, onTake, onNext, onLater, ref }: {
  prizes: Prize[]
  text: ListText
  /** the server has not answered yet */
  busy: boolean
  /** it is taken: the rows fly away, only the `missed` ones stay */
  out: boolean
  /** they have flown: the rows that stay close up */
  gone: boolean
  error: string | null
  /** prizes that could not be taken, each with the reason */
  missed: Record<number, string>
  onTake: () => void
  onNext: () => void
  onLater: () => void
  ref?: Ref<HTMLDivElement>
}) {
  const { phone, height } = useLayout()
  const left = out && Object.keys(missed).length > 0
  return (
    <>
      <div className="shade wp3-shade" />
      <div className="popw wp3-pop" role="group" aria-label={text.tag}>
        <span className="stks poptag"><span className="tp">{text.tag}</span></span>
        <div className="popc">
          <WordArt text={text.word} max={52} width={phone ? 290 : 340} tones={['c1', 'c0', 'c0', 'c3']} step={40} />
          <div ref={ref} className="lootl" role="list" style={{ maxHeight: height - (phone ? 330 : 400) }}>
            {prizes.map((p, k) => (!gone || missed[k]) && (
              <div key={k} role="listitem" data-fly={missed[k] ? undefined : p.kind} className={`lr ${p.kind === 'item' ? 'item' : ''} ${out && !missed[k] ? 'out' : ''}`} style={{ animationDelay: `${out ? k * 60 : 150 + k * 90}ms` }}>
                <span className="lri"><PrizeIcon prize={p} size={44} /></span>
                <span className="gg-grow"><b>{p.name}</b><small>{missed[k] ?? p.note}</small></span>
                <b className="lrv">{p.value}</b>
              </div>
            ))}
          </div>
          {error && <p role="alert" className="wp3-bad">{error} {text.kept}</p>}
          <Btn tone="l" className="wp3-take" data-focus onClick={left ? onNext : onTake} aria-busy={busy}>
            {left ? 'Dalej' : busy ? 'Chwilka...' : error ? 'Spróbuj jeszcze raz' : 'Odbierz'}
          </Btn>
          {error ? <button type="button" className="lnk" onClick={onLater}>Później</button> : <small className="gnote">{left ? text.kept : text.note}</small>}
        </div>
      </div>
    </>
  )
}
