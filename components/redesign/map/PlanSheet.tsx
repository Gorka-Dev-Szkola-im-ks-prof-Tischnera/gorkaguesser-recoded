'use client'

import { useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'

/** Let go after this many px, or after a flick, and the sheet is gone. */
const FAR_PX = 110
const FLICK = { px: 36, speed: 0.6 }

/**
 * The paper with the map: a torn sheet over the lower part of the photo on a phone, a card in the corner on a computer. It stays in the
 * page while closed, so the plan, the view and the pin survive. Not a modal: the photo behind it can still be turned.
 *
 * Opening it moves focus to the plan, closing hands it back. On a phone the sheet also goes down with a finger on its upper edge.
 */
export function PlanSheet({
  open,
  onClose,
  label,
  phone,
  focusRef,
  className = '',
  children,
}: {
  open: boolean
  /** left out while the map has to stay: the result of a round */
  onClose?: () => void
  label: string
  phone: boolean
  focusRef: RefObject<HTMLElement | null>
  className?: string
  children: ReactNode
}) {
  const [down, setDown] = useState(0)
  const grab = useRef<{ id: number; y: number; t: number } | null>(null)

  useEffect(() => {
    if (!open) return
    const before = document.activeElement
    focusRef.current?.focus({ preventScroll: true })
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [open, focusRef])

  function press(e: PointerEvent<HTMLDivElement>) {
    if (!phone || !onClose || !e.isPrimary || !(e.target instanceof Element) || e.target.closest('button, .planw, .mapfoot')) return
    grab.current = { id: e.pointerId, y: e.clientY, t: e.timeStamp }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function drag(e: PointerEvent<HTMLDivElement>) {
    if (grab.current?.id === e.pointerId) setDown(Math.max(0, e.clientY - grab.current.y))
  }
  function drop(e: PointerEvent<HTMLDivElement>) {
    const g = grab.current
    if (g?.id !== e.pointerId) return
    grab.current = null
    setDown(0)
    const px = e.clientY - g.y
    if (e.type !== 'pointercancel' && (px > FAR_PX || (px > FLICK.px && px / Math.max(1, e.timeStamp - g.t) > FLICK.speed))) onClose?.()
  }

  return (
    <div
      className={`mapbox fp-sheet ${className}`}
      role="dialog"
      aria-modal="false"
      aria-label={label}
      hidden={!open}
      style={down ? { translate: `0 ${down}px` } : undefined}
      onPointerDown={press}
      onPointerMove={drag}
      onPointerUp={drop}
      onPointerCancel={drop}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !onClose) return
        e.stopPropagation()
        onClose()
      }}
    >
      <div className="mapin">{children}</div>
    </div>
  )
}
