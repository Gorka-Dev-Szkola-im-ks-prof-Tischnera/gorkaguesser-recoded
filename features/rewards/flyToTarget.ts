/**
 * Reward flight — the pips that arc from the middle of the screen into the
 * navbar counters when something is credited.
 *
 * This lived as a private `useCallback` inside `ChestCeremony`, which meant the
 * puzzle settle, the bot-match payout and every future reward surface would
 * each have had to copy it. It has no React dependencies at all, so it is a
 * plain module function rather than a hook.
 *
 * It is decoration and must behave like decoration: it never blocks, never
 * throws, and silently does nothing when the target is off screen or the player
 * asked for reduced motion. The reward itself is banked by the API, not here.
 */
import { ggArt, type GGArtKey } from '@/lib/ggAssets'
import { GG_FLIGHT_LAYER_ID } from '@/components/appDocksLayers'

export type FlyKind = 'coins' | 'gems' | 'xp'

/** Which sticker flies for which currency. */
const PIP_ART: Record<FlyKind, GGArtKey> = {
  coins: 'coinG',
  gems: 'gemV2',
  xp: 'xpOrb',
}

/** More than this and the screen is confetti rather than feedback. */
const MAX_PIPS = 12

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * Where a pip should land.
 *
 * The navbar pills are `hidden sm:flex`, so below the `sm` breakpoint the
 * element still exists in the DOM but measures 0×0 at the top-left corner — and
 * a 0×0 element is perfectly truthy, so a bare `querySelector` check passes and
 * every pip flies into the corner. Hence the explicit size test and the
 * top-right fallback, which is roughly where the chrome is anyway.
 */
function landingPoint(kind: FlyKind): { x: number; y: number } | null {
  const target = document.querySelector(`[data-gg-fly-target="${kind}"]`)
  if (target) {
    const r = target.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) {
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    }
  }
  // No visible counter: aim at the top-right corner so the motion still reads
  // as "this went into your balance" instead of vanishing at 0,0.
  return { x: window.innerWidth - 28, y: 34 }
}

export interface FlyOptions {
  /** Where the pips start. Defaults to the centre of the viewport. */
  origin?: { x: number; y: number }
  /** Diameter of a pip in px. */
  size?: number
}

/**
 * Send one pip per entry in `kinds` toward its counter.
 *
 * Safe to call from anywhere, including outside React and during SSR (it is a
 * no-op without a document).
 */
export function flyToTarget(kinds: FlyKind[], opts: FlyOptions = {}): void {
  if (typeof document === 'undefined') return
  if (prefersReducedMotion()) return

  const layer = document.getElementById(GG_FLIGHT_LAYER_ID)
  if (!layer) return

  const originX = opts.origin?.x ?? window.innerWidth / 2
  const originY = opts.origin?.y ?? window.innerHeight / 2
  const size = opts.size ?? 34

  kinds.slice(0, MAX_PIPS).forEach((kind, i) => {
    const to = landingPoint(kind)
    if (!to) return

    const pip = document.createElement('img')
    pip.src = ggArt(PIP_ART[kind])
    pip.alt = ''
    pip.setAttribute('aria-hidden', 'true')
    pip.style.cssText = [
      'position:fixed',
      `left:${originX}px`,
      `top:${originY}px`,
      `width:${size}px;height:auto`,
      'translate:-50% -50%',
      'pointer-events:none',
      'will-change:transform,opacity',
    ].join(';')
    layer.appendChild(pip)

    const dx = to.x - originX
    const dy = to.y - originY
    const anim = pip.animate(
      [
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        {
          transform: `translate(calc(-50% + ${dx * 0.4}px), calc(-50% + ${dy * 0.25 - 60}px)) scale(1.15)`,
          opacity: 1,
          offset: 0.45,
        },
        {
          transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.35)`,
          opacity: 0,
        },
      ],
      { duration: 780 + i * 90, delay: i * 70, easing: 'cubic-bezier(.4,0,.5,1)', fill: 'forwards' },
    )
    anim.onfinish = () => pip.remove()
    anim.oncancel = () => pip.remove()
  })
}
