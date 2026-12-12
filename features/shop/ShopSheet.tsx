'use client'

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * The phone's item sheet: slides up from the bottom over a scrim, on the modal
 * layer (z-250, like GGModal), portalled to <body> so no tilted card or sticky
 * column above it can become its containing block.
 *
 * Escape, the scrim and the close button dismiss it. Focus moves into it on
 * open, Tab stays inside, and focus returns to the card that opened it. The
 * slide is a CSS animation, so the reduced-motion rules still it.
 */
export function ShopSheet({
  label,
  onClose,
  children,
}: {
  label: string
  onClose: () => void
  children: React.ReactNode
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)

  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus({ preventScroll: true })

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeRef.current()
        return
      }
      if (e.key !== 'Tab' || !panelRef.current) return
      const nodes = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (nodes.length === 0) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      opener?.focus({ preventScroll: true })
    }
  }, [])

  return createPortal(
    <div className="gg-sheet" role="presentation" onClick={() => closeRef.current()}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className="gg-sheet__panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="gg-sheet__head">
          <span className="gg-sheet__grip" aria-hidden />
          <span className="gg-sheet__title">{label}</span>
          <button type="button" className="gg-sheet__close" onClick={() => closeRef.current()} aria-label="Zamknij">
            ×
          </button>
        </div>
        <div className="gg-sheet__body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
