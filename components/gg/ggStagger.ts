import type { CSSProperties } from 'react'

/**
 * The per-row delay for a `gg-stagger` list.
 *
 * Deliberately a plain function returning a style object rather than a
 * component or a hook: it carries no `'use client'`, so a Server Component can
 * stagger its own rows without dragging the whole subtree across the RSC
 * boundary. The animation itself is the `gg-stagger` utility in globals.css,
 * which reads `--gg-i` and multiplies it by 55 ms.
 *
 *   {items.map((item, i) => (
 *     <Row key={item.id} className="gg-stagger" style={ggStagger(i)} />
 *   ))}
 *
 * `max` is load-bearing, not a nicety: a 200-row leaderboard would otherwise
 * leave its last row invisible for eleven seconds. Ten steps is enough for the
 * eye to read the list as arriving in sequence; past that it is just latency.
 */
export function ggStagger(i: number, max = 10): CSSProperties {
  return { ['--gg-i' as string]: Math.min(i, max) } as CSSProperties
}
