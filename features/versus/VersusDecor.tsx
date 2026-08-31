'use client'

import { ggArt } from '@/lib/ggAssets'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Decorative Background ─────────────────────────────────────────────────────

export function ArenaGridBG() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0"
      style={{
        backgroundImage: `
          linear-gradient(var(--gg-grid) 1px, transparent 1px),
          linear-gradient(90deg, var(--gg-grid) 1px, transparent 1px)
        `,
        backgroundSize: '26px 26px',
      }}
    />
  )
}

// ── VS Divider ────────────────────────────────────────────────────────────────

export function VsDivider() {
  return (
    <div className="flex shrink-0 select-none flex-col items-center gap-2">
      <span aria-hidden className="w-[3px] flex-1 bg-[var(--gg-rule)]" />
      <img
        src={ggArt('vs')}
        alt="kontra"
        draggable={false}
        className="w-[92px] max-w-none"
        style={{ filter: 'drop-shadow(5px 6px 0 var(--gg-shadow))', animation: 'ggfloat 4s ease-in-out infinite' }}
      />
      <span aria-hidden className="w-[3px] flex-1 bg-[var(--gg-rule)]" />
    </div>
  )
}
