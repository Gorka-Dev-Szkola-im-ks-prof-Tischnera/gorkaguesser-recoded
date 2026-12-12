'use client'

import { DEFAULT_START_HP } from '@/lib/versusTypes'
import { hpColor } from '@/features/versus/versusTheme'

// ── HP Bar ────────────────────────────────────────────────────────────────────

/** `max` is the HP the match started with (room.settings.startHp). */
export function HpBar({ hp, max = DEFAULT_START_HP }: { hp: number; max?: number }) {
  const pct = Math.max(0, Math.min(100, (hp / Math.max(1, max)) * 100))
  const color = hpColor(hp, max)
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
