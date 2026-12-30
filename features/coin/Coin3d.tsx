'use client'

import { useEffect, useRef, type CSSProperties } from 'react'
import { useReducedMotion } from '@/lib/reducedMotion'
import { FIRST_TURN, spin, type Turn } from './spin'

/** Eleven thin discs make the edge: black, cream, black, like the printed one. */
const RIM: CSSProperties[] = Array.from({ length: 11 }, (_, i) => i - 5).map((k) => ({
  transform: `translateZ(calc(var(--cs) * ${(k * 0.0106).toFixed(4)}))`,
  background: Math.abs(k) > 3 ? '#26222f' : k % 2 ? '#efe4d2' : '#fff6e6',
}))

/**
 * The GorkaCoin as a thing one can turn: two flat faces and an edge, in plain CSS (`.coin3`). It goes round slowly, a finger turns it, a flick
 * keeps it going. With reduced motion it stands, and still turns by hand. Its size is `--cs` on `.coin3`, set by the place it is in.
 */
export function Coin3d({ number, still = false }: { /** the number on its back, once somebody has it */ number?: number | null; /** something covers it, so it need not turn */ still?: boolean }) {
  const el = useRef<HTMLDivElement>(null)
  const turn = useRef<Turn>({ ...FIRST_TURN })
  const calm = useReducedMotion()
  useEffect(() => (el.current ? spin(el.current, turn.current, !calm && !still) : undefined), [calm, still])
  return (
    <div ref={el} className="coin3" role="img" aria-label="GorkaCoin z obu stron. Przeciągnij, żeby obrócić">
      <span aria-hidden className="c3s" />
      <div className="c3b">
        {RIM.map((style, k) => <u key={k} style={style} />)}
        <i className="c3f" />
        <i className="c3k"><b>#{number ?? '??'}</b></i>
      </div>
    </div>
  )
}
