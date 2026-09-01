'use client'

import { useEffect, useState } from 'react'
import { ggIcon } from '@/lib/ggAssets'
import { CARD, LIME, PINK, YELLOW } from '@/features/versus/versusTheme'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Lobby Countdown ───────────────────────────────────────────────────────────

export function LobbyCountdown({ endsAt }: { endsAt: number }) {
  const [secs, setSecs] = useState(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)))

  useEffect(() => {
    const id = setInterval(() => {
      setSecs(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)))
    }, 500)
    return () => clearInterval(id)
  }, [endsAt])

  const pct = (secs / 60) * 100
  const color = secs > 20 ? LIME : secs > 10 ? YELLOW : PINK

  return (
    <div
      className={`flex items-center gap-3 p-3 ${CARD} -rotate-[0.4deg]`}
      style={{ animation: 'ggtick 1s ease-in-out infinite' }}
    >
      <img src={ggIcon('fun', 'hourglass')} alt="" aria-hidden draggable={false} className="w-7 flex-none" />
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="gg-meta">Start za…</span>
          <span className="font-num text-lg leading-none" style={{ color }}>{secs}s</span>
        </div>
        <span className="relative block h-3 border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
          <span
            className="absolute inset-y-px left-px transition-[width] duration-500"
            style={{ width: `calc(${pct}% - 2px)`, background: color }}
          />
        </span>
      </div>
    </div>
  )
}
