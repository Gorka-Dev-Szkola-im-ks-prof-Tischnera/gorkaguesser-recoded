import type { DayPoint } from './types'

/** Empty-chart placeholder in the design's micro-caption voice. */
export function NoChartData() {
  return (
    <div className="flex h-20 items-center justify-center">
      <span className="gg-meta">BRAK DANYCH</span>
    </div>
  )
}

/**
 * Hard-edged trend line: no gradient wash, a flat tint under a 2px stroke and
 * square vertices, ruled against the dashed tape colour.
 */
export function MiniLineChart({ data, color = 'var(--gg-purple)' }: { data: DayPoint[]; color?: string }) {
  if (!data.length) return <NoChartData />
  const W = 300, H = 80, PAD = 10
  const maxVal = Math.max(...data.map(d => d.count), 1)
  const xs = data.map((_, i) => PAD + (i / Math.max(data.length - 1, 1)) * (W - PAD * 2))
  const ys = data.map(d => PAD + (1 - d.count / maxVal) * (H - PAD * 2))
  const line = xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ')
  const area = `M${xs[0].toFixed(1)},${H - PAD} ${line.slice(1)} L${xs[xs.length - 1].toFixed(1)},${H - PAD}Z`
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-20 w-full" preserveAspectRatio="none" role="img" aria-label="Wykres trendu">
      {[0.25, 0.5, 0.75, 1].map(f => (
        <line key={f} x1={PAD} y1={PAD + (1 - f) * (H - PAD * 2)} x2={W - PAD} y2={PAD + (1 - f) * (H - PAD * 2)} stroke="var(--gg-rule)" strokeWidth="1" strokeDasharray="4 5" />
      ))}
      <path d={area} fill={color} opacity="0.18" />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="miter" />
      {xs.map((x, i) => (
        <rect key={i} x={x - 2} y={ys[i] - 2} width="4" height="4" fill={color} stroke="var(--gg-edge)" strokeWidth="1">
          <title>{data[i].date}: {data[i].count}</title>
        </rect>
      ))}
    </svg>
  )
}

/**
 * The design's bar chart, drawn as real elements rather than SVG so every bar
 * keeps its black edge and hard offset shadow.
 */
export function MiniBarChart({ data, color = 'var(--gg-purple)' }: { data: DayPoint[]; color?: string }) {
  if (!data.length) return <NoChartData />
  const maxVal = Math.max(...data.map(d => d.count), 1)
  return (
    <div className="flex h-20 items-end gap-[3px]">
      {data.map((d, i) => (
        <span
          key={i}
          title={`${d.date}: ${d.count}`}
          className="min-w-[3px] flex-1 border-2 border-[var(--gg-edge)] shadow-[2px_2px_0_var(--gg-shadow)]"
          style={{ height: `${Math.max((d.count / maxVal) * 100, 3)}%`, background: color }}
        />
      ))}
    </div>
  )
}

/** Inset track + hard-edged accent fill + Palamecia figure. */
export function HorizBarChart({ data, color = 'var(--gg-purple)' }: { data: { label: string; value: number }[]; color?: string }) {
  const max = Math.max(...data.map(d => d.value), 1)
  return (
    <div className="space-y-2.5">
      {data.map(d => (
        <div key={d.label} className="flex items-center gap-2.5">
          <span className="w-32 shrink-0 truncate font-ui text-[12px] text-[var(--gg-muted)]">{d.label}</span>
          <div className="h-3 flex-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
            <div className="h-full" style={{ width: `${(d.value / max) * 100}%`, background: color }} />
          </div>
          <span className="w-14 shrink-0 text-right font-num text-[14px] text-[var(--gg-ink)] tabular-nums">{d.value.toLocaleString()}</span>
        </div>
      ))}
    </div>
  )
}
