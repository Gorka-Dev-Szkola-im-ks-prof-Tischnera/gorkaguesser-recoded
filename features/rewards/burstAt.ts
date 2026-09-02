/**
 * The particle burst, generalised out of the gift ceremony.
 *
 * `GiftCeremony` computed a twelve-spark fan in a `useMemo` and rendered it as
 * React elements. That fan is the single best-liked piece of motion in the
 * game, and every other celebration wants it: the podium, a level-up, a solved
 * puzzle, a purchase. Two things come out of here so the two versions cannot
 * drift:
 *
 *   `sparkFan()`  the pure vector maths, still used by the React version
 *   `burstAt()`   the same fan injected straight into the DOM
 *
 * The DOM version follows `flyToTarget`'s contract to the letter, because it is
 * the same kind of thing: decoration must never block, never throw, and quietly
 * do nothing when there is nowhere to draw or the player asked for reduced
 * motion. The reward was banked by the API, not by this file.
 */
import { ggArt, type GGArtKey } from '@/lib/ggAssets'
import { GG_FLIGHT_LAYER_ID } from '@/components/appDocksLayers'
import { prefersReducedMotion } from '@/lib/reducedMotion'

export interface SparkFanOptions {
  /** How far out the sparks travel, in px, before the per-index spread. */
  distance?: number
  /** Art for the two alternating particle sizes. */
  art?: readonly [GGArtKey, GGArtKey]
}

export interface Spark {
  x: number
  y: number
  delay: number
  size: number
  art: string
}

/** More than this and it stops reading as a burst and starts reading as snow. */
const MAX_SPARKS = 24

/**
 * An even fan, jittered by index so it does not look like a clock face.
 *
 * Deterministic on purpose: `Math.random` here would give a different fan on
 * every render for no visible benefit, and would make the React and DOM
 * versions of the same burst disagree.
 */
export function sparkFan(count = 12, opts: SparkFanOptions = {}): Spark[] {
  const n = Math.min(count, MAX_SPARKS)
  const base = opts.distance ?? 92
  const [artA, artB] = opts.art ?? (['sparkleWhite', 'star'] as const)
  return Array.from({ length: n }, (_, i) => {
    const angle = (i / n) * Math.PI * 2 + (i % 3) * 0.22
    const distance = base + (i % 4) * 26
    return {
      x: Math.round(Math.cos(angle) * distance),
      y: Math.round(Math.sin(angle) * distance),
      delay: 0.02 * i,
      size: i % 3 === 0 ? 22 : 15,
      art: ggArt(i % 2 === 0 ? artA : artB),
    }
  })
}

export interface BurstOptions extends SparkFanOptions {
  count?: number
  /**
   * Where to draw.
   *
   * Defaults to the flight layer in `AppDocks` (z-60), which is right for
   * anything on an ordinary page. A ceremony at z-260, or a match curtain
   * inside a fullscreen game root, has to pass its own container or the sparks
   * paint underneath it.
   */
  layer?: HTMLElement | null
}

/** Fire a burst centred on a viewport point. */
export function burstAt(x: number, y: number, opts: BurstOptions = {}): void {
  if (typeof document === 'undefined') return
  if (prefersReducedMotion()) return

  const layer = opts.layer ?? document.getElementById(GG_FLIGHT_LAYER_ID)
  if (!layer) return

  for (const s of sparkFan(opts.count ?? 12, opts)) {
    const pip = document.createElement('img')
    pip.src = s.art
    pip.alt = ''
    pip.setAttribute('aria-hidden', 'true')
    pip.style.cssText = [
      'position:fixed',
      `left:${x}px`,
      `top:${y}px`,
      `width:${s.size}px;height:auto`,
      'translate:-50% -50%',
      'pointer-events:none',
      'will-change:transform,opacity',
      `--gg-spark-x:${s.x}px`,
      `--gg-spark-y:${s.y}px`,
      `animation:ggspark 0.9s ease-out ${s.delay}s forwards`,
    ].join(';')
    // `animationend` rather than a timer: a cancelled or never-started
    // animation would otherwise leave the node in the layer forever.
    pip.addEventListener('animationend', () => pip.remove(), { once: true })
    pip.addEventListener('animationcancel', () => pip.remove(), { once: true })
    layer.appendChild(pip)
  }
}

/**
 * Fire a burst from the centre of an element.
 *
 * A no-op when the element is missing or measures 0x0 — a hidden button is
 * still perfectly truthy, and without the size test every burst from one would
 * go off in the top-left corner. Same lesson as `flyToTarget`'s landing point.
 */
export function burstFromElement(el: Element | null, opts: BurstOptions = {}): void {
  if (!el) return
  const r = el.getBoundingClientRect()
  if (r.width === 0 && r.height === 0) return
  burstAt(r.left + r.width / 2, r.top + r.height / 2, opts)
}
