'use client'

/**
 * XPCountUp — the XP number on the solo results, arriving instead of appearing.
 *
 * The point is the boost. `/api/game/finish` multiplies the earned XP by the
 * player's active boost and, until now, said nothing about it: the tile just
 * showed a bigger number than it would have otherwise, with no way to tell the
 * boost from a good round. So the count-up runs to the FULL granted amount and
 * then, one beat later, admits where part of it came from — `+N z boosta` on
 * its own line.
 *
 * `prefers-reduced-motion` skips the whole thing: final value, bonus line
 * already there, no rAF loop started at all.
 */

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export interface XPCountUpProps {
  /** XP actually granted — boost included. The count-up lands here. */
  total: number
  /** Of that total, how much came from the boost. 0 hides the bonus line. */
  bonus?: number
  /** Boost factor, for the caption (`×2`). Omitted → no factor shown. */
  multiplier?: number
  /** Count-up length. */
  durationMs?: number
  /** Wait before starting, so the tile has settled first. */
  delayMs?: number
  className?: string
  numberClassName?: string
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

function formatMultiplier(value: number): string {
  return `×${Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ',')}`
}

export default function XPCountUp({
  total,
  bonus = 0,
  multiplier,
  durationMs = 1100,
  delayMs = 250,
  className,
  numberClassName,
}: XPCountUpProps) {
  const target = Math.max(0, Math.round(total))
  const boostBonus = Math.max(0, Math.round(bonus))

  // Server render and first client render both show the final value, so the
  // markup matches on hydration and a JS-less viewer still sees the real
  // number. The effect rewinds to 0 and plays it forward.
  const [value, setValue] = useState(target)
  const [bonusIn, setBonusIn] = useState(true)
  const frame = useRef<number | null>(null)

  useEffect(() => {
    // State already initialises to the finished value, so there is nothing to
    // do here — and writing it back would be a synchronous setState in an
    // effect.
    if (prefersReducedMotion()) return

    let start: number | null = null
    let bonusTimer: ReturnType<typeof setTimeout> | null = null

    const step = (stamp: number) => {
      if (start === null) start = stamp
      const t = Math.min(1, (stamp - start) / Math.max(1, durationMs))
      setValue(Math.round(target * easeOutCubic(t)))
      if (t < 1) {
        frame.current = requestAnimationFrame(step)
      } else {
        frame.current = null
        bonusTimer = setTimeout(() => setBonusIn(true), 140)
      }
    }

    // The rewind happens inside the deferred callback rather than in the effect
    // body: the first frame writes t=0 anyway, so this only moves *when* the
    // state is written, not what the animation looks like.
    const startTimer = setTimeout(() => {
      setBonusIn(false)
      frame.current = requestAnimationFrame(step)
    }, delayMs)

    return () => {
      clearTimeout(startTimer)
      if (bonusTimer) clearTimeout(bonusTimer)
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      frame.current = null
    }
  }, [target, durationMs, delayMs])

  return (
    <span className={cn('flex flex-col items-center', className)}>
      <span
        className={cn('font-num leading-none tabular-nums', numberClassName)}
        aria-label={`Zdobyte XP: ${target}`}
      >
        +{value.toLocaleString('pl-PL')}
      </span>

      {boostBonus > 0 && (
        <span
          className={cn(
            'mt-1 font-mono text-[9px] font-bold uppercase tracking-[0.5px] text-[var(--gg-lime)]',
            'transition-all duration-300',
            bonusIn ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0',
          )}
        >
          <span className="font-num text-[11px] tabular-nums">
            +{boostBonus.toLocaleString('pl-PL')}
          </span>{' '}
          z boosta{multiplier && multiplier > 1 ? ` ${formatMultiplier(multiplier)}` : ''}
        </span>
      )}
    </span>
  )
}
