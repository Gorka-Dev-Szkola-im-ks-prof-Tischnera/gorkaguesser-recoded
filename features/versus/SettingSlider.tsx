'use client'

import { PINK } from '@/features/versus/versusTheme'

// ── Slider ────────────────────────────────────────────────────────────────────

export function SettingSlider({
  label, min, max, value, step = 1, onChange, format, hint, disabled = false,
}: {
  label: string
  min: number
  max: number
  value: number
  step?: number
  onChange: (v: number) => void
  format?: (v: number) => string
  /** One line under the slider: what the number means. */
  hint?: string
  disabled?: boolean
}) {
  const clamped = Math.min(max, Math.max(min, value))
  const pct = ((clamped - min) / (max - min)) * 100
  return (
    <div className={disabled ? 'opacity-60' : undefined}>
      <div className="mb-2 flex items-center justify-between">
        <span className="gg-meta">{label}</span>
        <span className="font-num text-base text-[var(--gg-ink)]">{format ? format(clamped) : clamped}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={clamped}
        disabled={disabled}
        aria-label={label}
        aria-valuetext={format ? format(clamped) : undefined}
        onChange={(e) => onChange(Number(e.target.value))}
        className="gg-slider h-3.5 w-full cursor-pointer appearance-none border-2 border-[var(--gg-edge)] outline-none disabled:cursor-not-allowed"
        style={{
          background: `linear-gradient(to right, ${PINK} ${pct}%, var(--gg-track) ${pct}%)`,
        }}
      />
      {hint && <p className="m-0 mt-1.5 font-ui text-xs text-[var(--gg-muted)]">{hint}</p>}
    </div>
  )
}
