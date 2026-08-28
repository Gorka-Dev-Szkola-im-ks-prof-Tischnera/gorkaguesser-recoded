'use client'

import { useEffect, useRef, useState } from 'react'
import { GGIcon } from '@/components/gg'
import { tipsFor, type Tip, type TipCategory } from '@/lib/tips'
import { cn } from '@/lib/utils'

/** Cross-fade half-cycle. Kept short so a 6 s slot still reads as one tip. */
const FADE_MS = 260

export interface TipRotatorProps {
  /** Narrows the pool — e.g. `versus` while the player waits for an opponent. */
  category?: TipCategory
  /** How long one tip stays up, in milliseconds. */
  intervalMs?: number
  className?: string
}

function shuffle(list: readonly Tip[]): Tip[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * A dashed strip that shows one tip and cross-fades to the next.
 *
 * The order is drawn on the client after mount — picking it during render
 * would make the server and the client disagree and React would log a
 * hydration mismatch. Rotation stops while the tab is hidden, and
 * `prefers-reduced-motion` swaps the text outright instead of fading.
 */
export default function TipRotator({ category, intervalMs = 6000, className }: TipRotatorProps) {
  const [queue, setQueue] = useState<Tip[]>([])
  const [index, setIndex] = useState(0)
  const [visible, setVisible] = useState(true)
  const [reduced, setReduced] = useState(false)
  const fadeRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Draw the order on the client only — picking it during render would make the
  // server and client disagree. Deferred a frame so it is not a synchronous
  // setState in an effect body; the strip renders empty for one frame either
  // way, since the queue starts empty on the server too.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setQueue(shuffle(tipsFor(category)))
      setIndex(0)
      setVisible(true)
    })
    return () => cancelAnimationFrame(id)
  }, [category])

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const sync = () => setReduced(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  // Rotate, but never while the tab is in the background.
  useEffect(() => {
    if (queue.length < 2) return

    let timer: ReturnType<typeof setInterval> | null = null

    const clearFade = () => {
      if (fadeRef.current) {
        clearTimeout(fadeRef.current)
        fadeRef.current = null
      }
    }

    const advance = () => {
      if (reduced) {
        setIndex((i) => (i + 1) % queue.length)
        return
      }
      setVisible(false)
      clearFade()
      fadeRef.current = setTimeout(() => {
        setIndex((i) => (i + 1) % queue.length)
        setVisible(true)
        fadeRef.current = null
      }, FADE_MS)
    }

    const start = () => {
      if (!timer) timer = setInterval(advance, intervalMs)
    }
    const stop = () => {
      if (timer) {
        clearInterval(timer)
        timer = null
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        stop()
        clearFade()
        setVisible(true) // don't leave it parked mid-fade
      } else {
        start()
      }
    }

    if (document.visibilityState === 'visible') start()
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      stop()
      clearFade()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [queue, intervalMs, reduced])

  const tip = queue[index] ?? null

  return (
    <div
      className={cn(
        'gg-sketch relative w-[min(420px,86vw)] px-4 pb-3.5 pt-5',
        className,
      )}
    >
      <span
        aria-hidden
        className="gg-tape absolute -left-2 -top-2.5 bg-[var(--gg-yellow)] text-[#141118]"
      >
        Porada
      </span>

      <div className="flex items-start gap-2.5">
        <span
          aria-hidden
          className="mt-[1px] flex h-[22px] w-[22px] flex-none items-center justify-center"
          style={{
            opacity: visible ? 1 : 0,
            transition: reduced ? undefined : `opacity ${FADE_MS}ms ease-in-out`,
          }}
        >
          {tip?.icon && <GGIcon group={tip.icon.group} name={tip.icon.name} size={22} />}
        </span>

        <p
          aria-live="polite"
          aria-atomic="true"
          className="m-0 min-h-[3.4em] font-ui text-[13px] leading-relaxed text-[var(--gg-ink)] sm:text-[13.5px]"
          style={{
            opacity: visible ? 1 : 0,
            transition: reduced ? undefined : `opacity ${FADE_MS}ms ease-in-out`,
          }}
        >
          {tip?.text ?? ''}
        </p>
      </div>
    </div>
  )
}
