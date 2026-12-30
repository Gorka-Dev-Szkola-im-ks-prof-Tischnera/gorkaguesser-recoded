import { useMemo } from 'react'
import { encodeQr } from './qr'

const QUIET = 3
/** Corner of a dot, and of the frame of a finder square. */
const R = 0.46
const FINDER = 7

/** The three big squares in the corners: a frame and a dot, drawn whole instead of from dots. */
const finder = (x: number, y: number) => {
  const box = (at: number, size: number, r: number) => {
    const s = size - 2 * r
    return `M${x + at + r} ${y + at}h${s}a${r} ${r} 0 0 1 ${r} ${r}v${s}a${r} ${r} 0 0 1 -${r} ${r}h-${s}a${r} ${r} 0 0 1 -${r} -${r}v-${s}a${r} ${r} 0 0 1 ${r} -${r}z`
  }
  return box(0, FINDER, 0.45) + box(1, FINDER - 2, 0.2) + box(2, FINDER - 4, 0.35)
}

/** Dots that grow together: a corner is round where nothing touches it. */
function draw(grid: boolean[][]): string {
  const n = grid.length
  const dark = (x: number, y: number) => grid[y]?.[x] === true
  const inFinder = (x: number, y: number) => (x < FINDER && (y < FINDER || y >= n - FINDER)) || (x >= n - FINDER && y < FINDER)
  let d = finder(QUIET, QUIET) + finder(QUIET + n - FINDER, QUIET) + finder(QUIET, QUIET + n - FINDER)
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!dark(x, y) || inFinder(x, y)) continue
      const [up, right, down, left] = [dark(x, y - 1), dark(x + 1, y), dark(x, y + 1), dark(x - 1, y)]
      const [a, b, c, e] = [up || left ? 0 : R, up || right ? 0 : R, down || right ? 0 : R, down || left ? 0 : R]
      const px = x + QUIET
      const py = y + QUIET
      const arc = (r: number, dx: number, dy: number) => (r ? `a${r} ${r} 0 0 1 ${dx} ${dy}` : '')
      d += `M${px + a} ${py}H${px + 1 - b}${arc(b, b, b)}V${py + 1 - c}${arc(c, -c, c)}H${px + e}${arc(e, -e, -e)}V${py + a}${arc(a, a, -a)}Z`
    }
  }
  return d
}

/**
 * A QR code drawn here as one SVG path: sharp at any size and no image service learns who invites whom. Ink on paper, because cameras want
 * dark on light. It fills the box it stands in up to `size`.
 */
export function QrCode({ value, size = 200, label }: { value: string; size?: number; label: string }) {
  const grid = useMemo(() => encodeQr(value), [value])
  const path = useMemo(() => (grid ? draw(grid) : ''), [grid])
  if (!grid) return null
  const n = grid.length + 2 * QUIET
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${n} ${n}`} style={{ display: 'block', width: size, maxWidth: '100%', height: 'auto' }}>
      <path d={path} fill="#141118" fillRule="evenodd" />
    </svg>
  )
}
