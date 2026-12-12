'use client'

import { useEffect, useState } from 'react'
import { ggIcon } from '@/lib/ggAssets'
import { LOBBY_COUNTDOWN_MS } from '@/lib/versusTypes'
import { CARD, LIME, PINK, YELLOW } from '@/features/versus/versusTheme'
import GGCountdown from '@/components/gg/GGCountdown'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Lobby Countdown ───────────────────────────────────────────────────────────

function secondsLeft(endsAt: number) {
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
}

/**
 * `durationMs` is the countdown's full length (15 s in a lobby, 5 s in a
 * quick match), so the bar starts full whatever it was. It used to be drawn
 * against a fixed 60 s and started a third full.
 */
export function LobbyCountdown({ endsAt, durationMs = LOBBY_COUNTDOWN_MS }: { endsAt: number; durationMs?: number }) {
  const total = Math.max(1, Math.round(durationMs / 1000))
  // Seeded with the full length; the first tick (immediate) corrects it, so
  // the render itself never reads the clock.
  const [secs, setSecs] = useState(total)

  useEffect(() => {
    const tick = () => setSecs(secondsLeft(endsAt))
    const first = setTimeout(tick, 0)
    const id = setInterval(tick, 250)
    return () => { clearTimeout(first); clearInterval(id) }
  }, [endsAt])

  const pct = Math.min(100, (secs / total) * 100)
  const color = secs > total * 0.5 ? LIME : secs > 3 ? YELLOW : PINK
  // The last three seconds are the ones anyone actually watches, so the tick
  // doubles in rate and the number itself starts landing on each beat.
  const urgent = secs <= 3 && secs > 0

  return (
    <>
    {/* The last three seconds, big: 3, 2, 1 stamped over the lobby. Portalled
        to the body by GGCountdown, so this tilted, ticking card is not its
        containing block. START belongs to the round screen that follows. */}
    <GGCountdown seconds={secs} />
    <div
      role="timer"
      aria-label={`Start za ${secs} s`}
      className={`flex items-center gap-3 p-3 ${CARD} -rotate-[0.4deg]`}
      style={{ animation: `ggtick ${urgent ? '0.5s' : '1s'} ease-in-out infinite` }}
    >
      <img src={ggIcon('fun', 'hourglass')} alt="" aria-hidden draggable={false} className="w-7 flex-none" />
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="gg-meta">Start za…</span>
          <span
            key={secs}
            className="font-num text-lg leading-none"
            style={{ color, animation: urgent ? 'ggslam 0.4s cubic-bezier(0.2, 1.4, 0.4, 1)' : undefined }}
          >
            {secs}s
          </span>
        </div>
        <span className="relative block h-3 border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
          <span
            className="absolute inset-y-px left-px transition-[width] duration-500"
            style={{ width: `calc(${pct}% - 2px)`, background: color }}
          />
        </span>
      </div>
    </div>
    </>
  )
}
