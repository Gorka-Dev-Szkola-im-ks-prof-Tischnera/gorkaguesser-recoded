'use client'

import { useEffect } from 'react'
import { cn } from '@/lib/utils'
import { GGSurface, type GGTilt } from './GGSurface'

/**
 * A die-cut panel with the dark title bar bolted across the top.
 *
 * Every sidebar, list card and modal in the design is this shape: hard edge,
 * cream halo, `--gg-deep` header in Palamecia small caps, body below.
 */
export function GGPanel({
  title,
  action,
  tilt = 'none',
  variant = 'default',
  headClassName,
  bodyClassName,
  className,
  children,
}: {
  title?: React.ReactNode
  /** Rendered at the right edge of the title bar — a close button, a counter. */
  action?: React.ReactNode
  tilt?: GGTilt
  variant?: 'default' | 'flat' | 'deep'
  headClassName?: string
  bodyClassName?: string
  className?: string
  children?: React.ReactNode
}) {
  return (
    <GGSurface variant={variant} tilt={tilt} className={cn('overflow-hidden', className)}>
      {title && (
        <div className={cn('gg-panel-head', headClassName)}>
          <span className="font-num text-[13px] tracking-[2px] text-white">{title}</span>
          {action}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </GGSurface>
  )
}

/**
 * Full-screen modal on the ink scrim. Locks the page behind it so the grid
 * paper does not scroll away.
 *
 * By default a backdrop click or Escape dismisses it. Pass `dismissible={false}`
 * when losing the dialog would throw work away — an in-progress crop, a
 * half-filled form — so the only way out is the explicit close button.
 *
 * Enter-only, and CSS-only, for the reason spelled out in
 * `app/(app)/template.tsx`: an exit needs a `closing` state that would sit
 * between the user's click and a mutation the server has often already made.
 * The scrim gets `gg-swap-in` (opacity, never a transform, or it becomes the
 * containing block for anything a consumer renders `fixed` inside it) and the
 * card gets `gg-pop-in`. The card carries a permanent `-rotate-[0.5deg]`, and
 * because Tailwind v4 compiles that to the independent `rotate` property, the
 * tilt survives the `transform` keyframe untouched.
 */
export function GGModal({
  title,
  onClose,
  footer,
  width = 480,
  dismissible = true,
  className,
  children,
}: {
  title: React.ReactNode
  onClose: () => void
  footer?: React.ReactNode
  width?: number
  /** False = backdrop click and Escape do not close. Default true. */
  dismissible?: boolean
  className?: string
  children: React.ReactNode
}) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose, dismissible])

  return (
    <div
      className="gg-swap-in fixed inset-0 z-[250] flex items-center justify-center bg-[rgb(11_7_19_/_0.78)] p-5"
      onClick={dismissible ? onClose : undefined}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        onClick={(e) => e.stopPropagation()}
        style={{ width: `min(${width}px, 94vw)` }}
        className={cn(
          'gg-pop-in max-h-[90vh] overflow-y-auto rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)]',
          'shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.55)] -rotate-[0.5deg]',
          className,
        )}
      >
        <div className="gg-panel-head sticky top-0 z-10">
          <span
            className="font-display text-lg tracking-[1px] text-white"
            style={{ textShadow: '2px 2px 0 var(--gg-pink)' }}
          >
            {title}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
          >
            ×
          </button>
        </div>
        {children}
        {footer && (
          <div className="gg-graph flex flex-wrap justify-end gap-3 border-t-[3px] border-[var(--gg-edge)] p-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
