import { prefersReducedMotion } from '@/lib/reducedMotion'
import { FLIGHT_LAYER_ID } from './flightLayer'

/**
 * Coins, gems and XP that fly to the island on top: from where they were earned to the purse or the level they belong to.
 * Decoration: it never waits, never throws and draws nothing with reduced motion or without an island. The numbers come from `bump()`.
 */
export type FlyKind = 'coins' | 'gems' | 'xp'

const ART: Record<FlyKind, string> = { coins: '/gg/r/3d/coin.webp', gems: '/gg/r/3d/gem.webp', xp: '/gg/r/3d/xp.webp' }

/** More than this is confetti, not an answer. */
const MOST = 12

/** The icon in the purse. A screen over the page has an island of its own, so the last one that can be seen counts. */
function landing(kind: FlyKind): DOMRect | null {
  const seen = [...document.querySelectorAll(`[data-gg-fly-target="${kind}"]`)].filter((x) => x.getClientRects().length > 0).at(-1)
  return (seen?.querySelector('.ic') ?? seen)?.getBoundingClientRect() ?? null
}

export interface FlyOptions {
  /** where they start, in pixels of the window. The middle of it when left out */
  origin?: { x: number; y: number }
  /** how big they are at the start, in pixels */
  size?: number
}

/** One picture for each entry of `kinds`, one after another. */
export function flyToTarget(kinds: FlyKind[], { origin, size }: FlyOptions = {}): void {
  if (typeof document === 'undefined' || prefersReducedMotion()) return
  const layer = document.getElementById(FLIGHT_LAYER_ID)
  if (!layer) return
  const x = origin?.x ?? window.innerWidth / 2
  const y = origin?.y ?? window.innerHeight / 2

  kinds.slice(0, MOST).forEach((kind, i) => {
    const to = landing(kind)
    if (!to) return
    const side = size ?? Math.max(34, to.width * 1.15)
    const dx = to.left + to.width / 2 - x
    const dy = to.top + to.height / 2 - y
    const out = [Math.cos(i * 2.4) * side * 1.3, Math.sin(i * 2.4) * side * 0.9]

    const pip = document.createElement('img')
    pip.src = ART[kind]
    pip.alt = ''
    pip.style.cssText = `position:absolute;left:${x - side / 2}px;top:${y - side / 2}px;width:${side}px;height:${side}px;opacity:0`
    layer.append(pip)
    const flight = pip.animate(
      [
        { transform: 'scale(.3)', opacity: 0 },
        { transform: `translate(${out[0]}px, ${out[1]}px) scale(1.1) rotate(-14deg)`, opacity: 1, offset: 0.28, easing: 'cubic-bezier(.5,0,.8,.5)' },
        { transform: `translate(${dx}px, ${dy}px) scale(${to.width / side})`, opacity: 1, offset: 0.94 },
        { transform: `translate(${dx}px, ${dy}px) scale(.2)`, opacity: 0 },
      ],
      { duration: 720 + i * 30, delay: i * 55, easing: 'cubic-bezier(.2,.8,.4,1)' },
    )
    flight.onfinish = flight.oncancel = () => pip.remove()
  })
}

/** Everything in a list that belongs on the island leaves its row: rows carry `data-fly="coins|gems|xp"`. */
export function payIn(list: Element | null | undefined): void {
  list?.querySelectorAll<HTMLElement>('[data-fly]').forEach((row) => {
    const kind = row.dataset.fly
    if (kind !== 'coins' && kind !== 'gems' && kind !== 'xp') return
    const at = (row.querySelector('.ic') ?? row).getBoundingClientRect()
    flyToTarget(Array<FlyKind>(kind === 'coins' ? 5 : 3).fill(kind), { origin: { x: at.left + at.width / 2, y: at.top + at.height / 2 } })
  })
}
