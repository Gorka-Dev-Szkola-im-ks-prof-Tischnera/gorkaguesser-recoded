import type { CSSProperties } from 'react'

const channel = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
/** How bright ink can still be read on: a contrast of 4.6 with #141118. */
const BRIGHT = 0.21

/** The colour of a class, lifted towards white until ink reads on it and it reads on ink. An admin may pick any colour, a dark one too. */
export function classColor(hex: string): string {
  let rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  if (rgb.some(Number.isNaN)) return '#ffd02e'
  while (0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]) < BRIGHT) rgb = rgb.map((v) => v + (1 - v) * 0.08)
  return `rgb(${rgb.map((v) => Math.round(v * 255)).join(' ')})`
}

/** Everything inside takes the colour of the class. */
export const inColor = (hex: string) => ({ '--ec': classColor(hex) }) as CSSProperties

/** The sun with the name of a class. A name that does not fit is cut to its first letters, so say it in full next to it. */
export const fitsEmblem = (name: string) => name.length <= 4
export function Emblem({ name, color, small, cls = '' }: { name: string; color: string; small?: boolean; cls?: string }) {
  const short = fitsEmblem(name) ? name : name.slice(0, 3)
  return (
    <span className={`klem ${small ? 'sm' : ''} ${short.length > 2 ? `wp9-l${short.length}` : ''} ${cls}`} role="img" aria-label={`Klasa ${name}`} style={inColor(color)}><b>{short}</b></span>
  )
}
