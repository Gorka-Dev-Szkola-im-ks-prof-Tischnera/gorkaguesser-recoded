'use client'

import { useEffect, useRef } from 'react'
import type { RouteNow } from './useSchoolWalk'

/** More steps than this share their pips. */
const PIPS = 14

/** The route over the 360: which step this is and how far is left. A tap on it turns you to the next arrow, which may be behind you. */
export function RouteBanner({
  route,
  onShowNext,
  onStop,
  takeFocus,
  onFocusTaken,
}: {
  route: RouteNow
  onShowNext: () => void
  onStop: () => void
  /** the last step came from the keyboard, and there is no arrow left to go on from */
  takeFocus: boolean
  onFocusTaken: () => void
}) {
  const { target, step, steps, arrived, next, metres } = route
  const end = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!takeFocus) return
    end.current?.focus({ preventScroll: true })
    onFocusTaken()
  }, [takeFocus, onFocusTaken])

  const count = Math.min(steps, PIPS)
  const now = Math.floor((step / Math.max(1, steps)) * count)
  const text = (
    <>
      <small>{arrived ? 'Jesteś na miejscu' : `Krok ${step + 1} z ${steps} · zostało ${metres} m`}</small>
      <b>{target.name}</b>
      <span aria-hidden className="pips">{Array.from({ length: count }, (_, k) => <i key={k} className={k < now ? 'g' : k === now ? 'now' : ''} />)}</span>
    </>
  )
  return (
    <div className={`xrb ${arrived ? 'there' : ''}`}>
      <span aria-hidden className={`ic ${arrived ? 'ic-check' : 'i-target'}`} />
      <span className="sr-only" role="status">{arrived ? `Jesteś na miejscu: ${target.name}` : `Krok ${step + 1} z ${steps}. ${next ? `Idź: ${next.label}. ` : ''}Do celu ${metres} m.`}</span>
      {arrived ? <span className="gg-grow">{text}</span> : <button type="button" className="gg-grow wp10-rb" aria-label="Pokaż następną strzałkę" onClick={onShowNext}>{text}</button>}
      <button ref={end} type="button" className="xrbx" aria-label={arrived ? 'Zakończ trasę' : `Przerwij trasę do: ${target.name}`} onClick={onStop}>{arrived ? 'Zakończ trasę' : 'X'}</button>
    </div>
  )
}
