'use client'

import { useEffect, useRef } from 'react'
import { wayName } from './FloorArrows'
import { metres, type WalkArrow } from './walkGraph'

/**
 * The ways on from a 360 that does not know its directions, so nothing can lie on its floor: a row of buttons, each with an arrow that points
 * the way the plan does.
 */
export function WayList({
  arrows,
  next,
  back,
  busy,
  notes,
  onWalk,
  onWarm,
  takeFocus,
  onFocusTaken,
}: {
  arrows: readonly WalkArrow[]
  /** the 360s the route goes to and comes from */
  next: number | null
  back: number | null
  busy: string | null
  /** say which arrows were only worked out from the plan */
  notes: boolean
  onWalk: (a: WalkArrow, keyboard: boolean) => void
  onWarm: (key: string | null) => void
  takeFocus: boolean
  onFocusTaken: () => void
}) {
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!takeFocus || busy !== null) return
    const to = row.current?.querySelector<HTMLButtonElement>('.next') ?? row.current?.querySelector('button')
    to?.focus({ preventScroll: true })
    onFocusTaken()
  }, [takeFocus, onFocusTaken, busy])

  const role = (a: WalkArrow) => (a.toId === next ? 'next' : a.toId === back ? 'back' : null)
  return (
    <div className="wp10-ways" role="group" aria-label="Dokąd możesz pójść">
      <small>Dokąd dalej · strzałki jak na planie</small>
      <div ref={row}>
        {[...arrows].sort((a, b) => Number(b.toId === next) - Number(a.toId === next)).map((a) => (
          <button
            key={a.key}
            type="button"
            className={`${role(a) ?? ''} ${a.auto ? 'auto' : ''}`}
            disabled={busy !== null}
            aria-label={wayName(a, role(a))}
            onClick={(e) => onWalk(a, e.detail === 0)}
            onPointerEnter={() => onWarm(a.key)}
            onFocus={() => onWarm(a.key)}
          >
            <i aria-hidden style={{ transform: `rotate(${a.bearing.toFixed(3)}rad)` }} />
            <span aria-hidden><b>{role(a) === 'back' ? 'Wróć' : a.label}</b><small>{metres(a.distance)} m{notes && a.auto && ' · auto'}</small></span>
          </button>
        ))}
      </div>
    </div>
  )
}
