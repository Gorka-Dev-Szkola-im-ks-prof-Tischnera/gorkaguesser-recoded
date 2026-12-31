'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { WordArt } from '@/components/redesign/WordArt'
import { useLayout } from '@/components/redesign/useLayout'
import { Paper } from './parts'

/** What stands in the place of a form once it has gone out: what happens next and where to go from here. It takes the focus the form had. */
export function Sent({ actions, children }: { actions: ReactNode; children: ReactNode }) {
  const { phone } = useLayout()
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    card.current?.focus({ preventScroll: true })
    card.current?.scrollIntoView()
  }, [])
  return (
    <Paper>
      <div ref={card} id="wyslane" tabIndex={-1} className="gok" role="status">
        <h2 aria-label="Wysłane!"><WordArt text="WYSŁANE!" max={phone ? 56 : 76} width={phone ? 290 : 420} /></h2>
        <p>{children}</p>
        <div className="gcta">{actions}</div>
      </div>
    </Paper>
  )
}
