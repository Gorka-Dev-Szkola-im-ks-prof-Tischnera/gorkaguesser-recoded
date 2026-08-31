'use client'

import { hpColor } from '@/features/versus/versusTheme'

// ── HP Bar ────────────────────────────────────────────────────────────────────

export function HpBar({ hp, max = 2000 }: { hp: number; max?: number }) {
  const pct = Math.max(0, Math.min(100, (hp / max) * 100))
  const color = hpColor(hp)
  return (
    <div className="flex w-full items-center gap-1.5">
      <span className="relative h-2 flex-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
        <span
          className="absolute inset-y-px left-px transition-[width] duration-500"
          style={{ width: `calc(${pct}% - 2px)`, background: color }}
        />
      </span>
      <span className="font-num text-[11px] leading-none tabular-nums" style={{ color }}>{hp}</span>
    </div>
  )
}
