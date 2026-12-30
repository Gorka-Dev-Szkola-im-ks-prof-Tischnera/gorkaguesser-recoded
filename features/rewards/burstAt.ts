import { prefersReducedMotion } from '@/lib/reducedMotion'
import { FLIGHT_LAYER_ID } from './flightLayer'

/** Scraps of paper in the colours of the stickers, with a star between them now and then. */
const PAPER = ['#ff3d9a', '#ffd02e', '#22c9e0', '#8fd41f', '#fff8ec', '#7b2ff2']
const CUT = ['polygon(8% 0,100% 12%,88% 100%,0 86%)', 'polygon(0 10%,92% 0,100% 88%,14% 100%)', 'polygon(50% 0,100% 100%,0 84%)']

/** More than this is snow, not a burst. */
const MOST = 24

export interface BurstOptions {
  count?: number
  /** how far they fly, in pixels */
  distance?: number
  /** where to draw: something fixed over the whole window. The layer of AppOver, which lies over every page and loot screen, when left out */
  layer?: HTMLElement | null
}

/** Paper scraps from one point of the window. Decoration, like flyToTarget: nothing with reduced motion. */
export function burstAt(x: number, y: number, { count = 14, distance = 92, layer }: BurstOptions = {}): void {
  if (typeof document === 'undefined' || prefersReducedMotion()) return
  const sky = layer ?? document.getElementById(FLIGHT_LAYER_ID)
  if (!sky) return
  const n = Math.min(count, MOST)
  for (let i = 0; i < n; i++) {
    const angle = (i / n) * Math.PI * 2 + (i % 3) * 0.22
    const far = distance + (i % 4) * distance * 0.28
    const star = i % 5 === 0
    const side = star ? 26 : 11 + (i % 3) * 4
    const bit = document.createElement('i')
    bit.style.cssText = `position:absolute;left:${x - side / 2}px;top:${y - side / 2}px;width:${side}px;height:${star ? side : side * 1.5}px;${star ? 'background:url(/gg/r/3d/star.webp) center/contain no-repeat' : `background:${PAPER[i % PAPER.length]};clip-path:${CUT[i % CUT.length]}`}`
    sky.append(bit)
    const dx = Math.cos(angle) * far
    const dy = Math.sin(angle) * far
    const turn = (i % 2 ? 1 : -1) * (160 + (i % 4) * 90)
    const flight = bit.animate(
      [
        { transform: 'scale(.4)', opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${turn * 0.7}deg)`, opacity: 1, offset: 0.55, easing: 'cubic-bezier(.4,0,1,1)' },
        { transform: `translate(${dx * 1.15}px, ${dy + distance * 0.9}px) rotate(${turn}deg) scale(.7)`, opacity: 0 },
      ],
      { duration: 860 + (i % 4) * 80, easing: 'cubic-bezier(.1,.8,.3,1)' },
    )
    flight.onfinish = flight.oncancel = () => bit.remove()
  }
}

/** The same from the middle of an element. Nothing when it is not on the screen. */
export function burstFromElement(el: Element | null, options: BurstOptions = {}): void {
  const at = el?.getBoundingClientRect()
  if (at && (at.width || at.height)) burstAt(at.left + at.width / 2, at.top + at.height / 2, options)
}
