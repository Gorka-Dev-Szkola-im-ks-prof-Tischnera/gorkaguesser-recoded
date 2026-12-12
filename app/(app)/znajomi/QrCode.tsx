import { useMemo } from 'react'
import { encodeQr } from './qr'

/**
 * A QR code drawn locally as one SVG path (crisp at any size, no image
 * service). Always ink on white with the standard four-module quiet zone,
 * whatever the theme: phone cameras want dark on light.
 */
export function QrCode({ value, size = 200, label }: { value: string; size?: number; label: string }) {
  const grid = useMemo(() => encodeQr(value), [value])
  const path = useMemo(() => {
    if (!grid) return ''
    let d = ''
    grid.forEach((row, y) => {
      let x = 0
      while (x < row.length) {
        if (!row[x]) { x++; continue }
        const start = x
        while (x < row.length && row[x]) x++
        d += `M${start + 4} ${y + 4}h${x - start}v1h-${x - start}z`
      }
    })
    return d
  }, [grid])

  if (!grid) return null
  const n = grid.length + 8
  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${n} ${n}`}
      shapeRendering="crispEdges"
      className="block h-auto max-w-full"
    >
      <rect width={n} height={n} fill="#FFFFFF" />
      <path d={path} fill="#141118" />
    </svg>
  )
}
