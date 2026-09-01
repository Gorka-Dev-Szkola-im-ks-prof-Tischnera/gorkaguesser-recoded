import type { ReactNode } from 'react'
import { META_LINE } from './styleTokens'

/** A KPI tile: die-cut card, icon + micro-label, Palamecia figure, delta line. */
export default function StatCard({ icon, label, value, sub, accent, tilt = 0 }: { icon: ReactNode; label: string; value: string | number; sub?: string; accent?: string; tilt?: number }) {
  return (
    <div
      className="gg-surface px-4 py-3.5"
      style={{ transform: tilt ? `rotate(${tilt}deg)` : undefined }}
    >
      <div className="flex items-center gap-2.5">
        <span className="flex-none">{icon}</span>
        <span className="gg-meta truncate">{label}</span>
      </div>
      <p className="mt-2 truncate font-num text-[26px] leading-none tabular-nums" style={{ color: accent ?? 'var(--gg-ink)' }}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </p>
      {sub && <p className={`mt-1.5 truncate ${META_LINE}`}>{sub}</p>}
    </div>
  )
}
