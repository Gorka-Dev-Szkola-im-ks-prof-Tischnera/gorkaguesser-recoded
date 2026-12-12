'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { ggArt } from '@/lib/ggAssets'
import { useReducedMotion } from '@/lib/reducedMotion'

/* eslint-disable @next/next/no-img-element -- design art from /public at fixed
   sizes; the optimiser adds a request per sticker for no benefit. */

/**
 * The curtain that covers the panorama while a round loads, then lifts.
 *
 * The whole point is the timing contract, and it is lifted straight from the
 * gift ceremony (`features/gifting/GiftCeremony.tsx`): the hold is measured
 * from when the curtain OPENED, not from when the panorama reported ready. A
 * cached sphere that resolves in 40 ms still gets the full beat, so entering a
 * round always feels the same; a slow one has already spent the hold and lifts
 * the instant it lands. Without that floor, a fast round looks like a glitch.
 *
 * `ceilingMs` is the safety net. `PanoramaViewer` reports failures through its
 * own `onError` and draws its own error card, so a sphere that never loads
 * must not be able to strand the player behind a ticket.
 *
 * Reduced motion is handled explicitly rather than left to the global CSS
 * block, because that block only collapses the animations: the lift is driven
 * by timers and by `ready`, so without this the ticket would simply sit there
 * for the full hold with nothing moving.
 */

/** How long the lift itself takes. Must match `ggcurtain`'s duration below. */
const LIFT_MS = 380

export interface GGMatchIntroProps {
  /** Big line: "Runda 3", or the mode name on the first round. */
  title: string
  /** Small line under it: the map, the mode, the opponent. */
  subtitle?: string
  /** Modifier names, rendered as die-cut chips. Kept short. */
  chips?: readonly string[]
  /**
   * Has the panorama finished loading? Wire this to `PanoramaViewer`'s
   * `onReady`, which fires once per viewer construction, i.e. once per round.
   */
  ready: boolean
  /**
   * Floor on how long the ticket is held, from mount. Round one deserves the
   * full beat; later rounds want roughly half, or five of them in a row starts
   * to feel like waiting.
   */
  minMs?: number
  /** Hard ceiling, whatever `ready` does. */
  ceilingMs?: number
  /** Called once the curtain has finished lifting. Unmount it here. */
  onDone: () => void
  className?: string
}

export function GGMatchIntro({
  title,
  subtitle,
  chips = [],
  ready,
  minMs = 900,
  ceilingMs = 2500,
  onDone,
  className,
}: GGMatchIntroProps) {
  const [lifting, setLifting] = useState(false)

  // Stamped in an effect, not during render: `Date.now()` in a render body is
  // impure and the lint rule rightly rejects it.
  const openedAt = useRef<number | null>(null)
  useEffect(() => { openedAt.current = Date.now() }, [])

  // Subscribed, so the OS setting and the in-app "mniej ruchu" switch both
  // count, including a flip while the curtain is down.
  const reduced = useReducedMotion()

  // Lift when the panorama is there AND the floor has been paid.
  useEffect(() => {
    if (!ready || lifting) return
    const spent = openedAt.current === null ? 0 : Date.now() - openedAt.current
    const hold = reduced ? 0 : Math.max(0, minMs - spent)
    const id = setTimeout(() => setLifting(true), hold)
    return () => clearTimeout(id)
  }, [ready, lifting, minMs, reduced])

  // Lift regardless once the ceiling is up. A panorama that never arrives is
  // the viewer's problem to report, not a reason to trap the player.
  useEffect(() => {
    const id = setTimeout(() => setLifting(true), ceilingMs)
    return () => clearTimeout(id)
  }, [ceilingMs])

  useEffect(() => {
    if (!lifting) return
    const id = setTimeout(onDone, reduced ? 0 : LIFT_MS)
    return () => clearTimeout(id)
  }, [lifting, onDone, reduced])

  return (
    <div
      /* Absolute, not fixed: this lives inside the game screen's own root,
         which is already the fullscreen fixed box. z-index is therefore scoped
         to that root's stacking context and only has to clear its HUD. */
      className={cn(
        'pointer-events-none absolute inset-0 z-[120] flex flex-col items-center justify-center gap-4',
        'bg-[rgb(11_7_19_/_0.92)]',
        className,
      )}
      role="status"
      aria-live="polite"
      style={lifting ? { animation: `ggcurtain ${LIFT_MS}ms ease-in forwards` } : undefined}
    >
      <img
        src={ggArt('crosshair')}
        alt=""
        aria-hidden
        draggable={false}
        className="w-14 opacity-80"
        style={{ animation: 'ggfloat 3.2s ease-in-out infinite' }}
      />

      <div
        className="relative flex -rotate-[1.2deg] flex-col items-center gap-1.5 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-8 py-5 shadow-[0_0_0_3px_var(--gg-halo),8px_10px_0_rgb(0_0_0_/_0.5)]"
        style={{ animation: 'ggslam 0.4s cubic-bezier(0.2, 1.4, 0.4, 1)' }}
      >
        <span className="font-display text-[30px] uppercase leading-none tracking-[2px] text-[var(--gg-ink)]">
          {title}
        </span>
        {subtitle && (
          <span className="font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">
            {subtitle}
          </span>
        )}
      </div>

      {chips.length > 0 && (
        <div className="flex max-w-[92vw] flex-wrap items-center justify-center gap-2">
          {chips.map((c, i) => (
            <span
              key={c}
              className="gg-stagger border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.45)]"
              style={{ ['--gg-i' as string]: i, rotate: i % 2 ? '1.5deg' : '-1.5deg' }}
            >
              {c}
            </span>
          ))}
        </div>
      )}

      <span className="font-hand text-[20px] text-[var(--gg-pink)]">
        {ready ? 'gotowe!' : 'ładowanie panoramy…'}
      </span>
    </div>
  )
}
