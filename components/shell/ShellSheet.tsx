'use client'

import { useEffect, useId, useRef } from 'react'
import { cn } from '@/lib/utils'

/**
 * The shell's one sheet: a bottom sheet on a phone, a die-cut card in the
 * middle of the screen from `sm` up. Settings and the "Więcej" menu both use
 * it, so there is exactly one way a panel slides into this app.
 *
 * Geometry: the overlay is `fixed inset-0` at the modal layer (z-250, see
 * components/appDocksLayers.ts) and is rendered by `ShellOverlays` straight
 * under the (app) layout, so no ancestor can re-anchor it. The panel itself is
 * the only thing that moves, and it moves with the independent `translate`
 * property (`gg-sheet-in` in shell.css), so the tilt on the desktop card is
 * not clobbered. Nothing inside a sheet may be `position: fixed`.
 *
 * Behaviour: Escape and a backdrop tap close it; focus moves into the panel on
 * open, Tab cycles inside it, and focus returns to whatever opened it.
 */
export default function ShellSheet({
  open,
  onClose,
  title,
  accent = 'var(--gg-pink)',
  children,
  className,
}: {
  open: boolean
  onClose: () => void
  title: string
  /** Colour of the title's hard shadow and the grab tape. */
  accent?: string
  children: React.ReactNode
  className?: string
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const panel = panelRef.current
    // Focus the first control, or the panel itself so Escape and Tab work.
    const first = panel?.querySelector<HTMLElement>(
      'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )
    ;(first ?? panel)?.focus({ preventScroll: true })

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key !== 'Tab' || !panel) return
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null)
      if (focusables.length === 0) return
      const firstEl = focusables[0]
      const lastEl = focusables[focusables.length - 1]
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault()
        lastEl.focus()
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault()
        firstEl.focus()
      }
    }
    document.addEventListener('keydown', onKey)

    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      opener?.focus?.({ preventScroll: true })
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="gg-swap-in fixed inset-0 z-[250] flex items-end justify-center bg-[rgb(11_7_19_/_0.72)] sm:items-center sm:p-5"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        style={{ ['--gg-sheet-accent' as string]: accent }}
        className={cn(
          'gg-sheet-in gg-sheet relative flex max-h-[88dvh] w-full flex-col overflow-hidden outline-none',
          'border-t-4 border-[var(--gg-edge)] bg-[var(--gg-card)]',
          'sm:max-h-[86dvh] sm:w-[min(480px,94vw)] sm:-rotate-[0.6deg] sm:rounded-[4px] sm:border-[3px]',
          'sm:shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.55)]',
          className,
        )}
      >
        {/* Grab tape: phones only, where this is a sheet you could swipe. */}
        <span aria-hidden className="gg-sheet-grab sm:hidden" />

        <div className="gg-panel-head flex-none py-2 pl-4 pr-1.5">
          <h2
            id={titleId}
            className="m-0 font-display text-[19px] uppercase tracking-[1px] text-white"
            style={{ textShadow: `2px 2px 0 ${accent}` }}
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center border-0 bg-transparent font-mono text-2xl font-bold leading-none text-white transition-colors hover:text-[var(--gg-pink)]"
          >
            ×
          </button>
        </div>

        <div className="gg-sheet-body min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>
  )
}
