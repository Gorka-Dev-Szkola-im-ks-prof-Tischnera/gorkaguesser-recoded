'use client'

import type { Ref } from 'react'
import { useLayout } from '@/components/redesign/useLayout'
import { PrizeIcon } from './PrizeArt'
import type { Prize } from './prizes'

/** More than this do not fit under a low screen: then the tray turns a page. */
const PAGE = 5

/**
 * What has come out so far, one slot for each prize: at the bottom of a phone, on the right of a computer. The pictures are there from the
 * start, hidden, so that they are loaded when the prize lands and on the list after it.
 */
export function Tray({ prizes, got, ref }: { prizes: Prize[]; got: number[]; ref?: Ref<HTMLDivElement> }) {
  const { phone } = useLayout()
  const pages = Math.ceil(prizes.length / PAGE)
  const from = Math.min(pages - 1, Math.floor(got.length / PAGE)) * PAGE
  return (
    <div ref={ref} className="l3t" role="list" aria-label={`Łup: ${got.length} z ${prizes.length}`}>
      {prizes.slice(from, from + PAGE).map((p, k) => {
        const on = got.includes(from + k)
        return (
          <span key={from + k} data-slot={from + k} role="listitem" aria-label={on ? `${p.name} ${p.value}` : 'Jeszcze w środku'} className={`l3s ${on ? 'on' : ''} ${p.kind === 'item' ? 'item' : ''}`}>
            <i />
            <PrizeIcon prize={p} size={phone ? 46 : 72} />
            {on && <b aria-hidden>{p.value}</b>}
          </span>
        )
      })}
    </div>
  )
}
