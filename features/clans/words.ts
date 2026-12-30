import { money } from '@/components/redesign/Island'
import { count } from '@/features/people/words'
import type { ClassRow } from './types'

export const people = (n: number) => count(n, 'osoba', 'osoby', 'osób')
export const pts = (n: number) => `${money(n)}\u00a0pkt`

/** How far the class is from the one above it, or how far ahead it is when nobody is above. */
export function placeText(row: ClassRow, all: ClassRow[]): string {
  const at = `#${row.rank} w szkole`
  const above = all.find((c) => c.rank === row.rank - 1)
  const below = all.find((c) => c.rank === row.rank + 1)
  if (above) return above.points === row.points ? `${at} · łeb w łeb z ${above.name}` : `${at} · do #${above.rank} brakuje ${pts(above.points - row.points)}`
  return below && row.points > below.points ? `${at} · ${pts(row.points - below.points)} przed #${below.rank}` : at
}

/** One sentence about the class on the card and the one next to it. `ours` is the viewer's own class: one of the two, or none. */
export function duelText(row: ClassRow, rival: ClassRow, ours?: ClassRow): string {
  const gap = rival.points - row.points
  if (!ours) return gap === 0 ? 'Idą łeb w łeb.' : gap > 0 ? `Do ${rival.name} brakuje im ${pts(gap)}.` : `Są przed ${rival.name} o ${pts(-gap)}.`
  if (gap === 0) return 'Idziecie łeb w łeb.'
  if (ours === row) return gap > 0 ? `Do ${rival.name} brakuje Wam ${pts(gap)}.` : `Uciekacie im o ${pts(-gap)}.`
  return gap > 0 ? `Jesteście przed nimi o ${pts(gap)}.` : `Żeby ich dogonić, brakuje Wam ${pts(-gap)}.`
}
