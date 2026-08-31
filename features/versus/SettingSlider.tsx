'use client'

import { PINK } from '@/features/versus/versusTheme'

// ── Slider ────────────────────────────────────────────────────────────────────

export function SettingSlider({
  label, min, max, value, step = 1, onChange, format,
}: {
  label: string
  min: number
  max: number
  value: number
  step?: number
  onChange: (v: number) => void
  format?: (v: number) => string
}) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label className="gg-meta">{label}</label>
        <span className="font-num text-base text-[var(--gg-ink)]">{format ? format(value) : value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="slider-thumb h-3.5 w-full cursor-pointer appearance-none border-2 border-[var(--gg-edge)] outline-none"
        style={{
          background: `linear-gradient(to right, ${PINK} ${pct}%, var(--gg-track) ${pct}%)`,
        }}
      />
    </div>
  )
}
