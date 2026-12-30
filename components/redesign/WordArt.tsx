import type { CSSProperties } from 'react'

/** Advance widths of the titling face in em, so a word can be sized to a target width before the font is there. scripts/fonts/gg-faces.py prints them. A space is .32em wide (`.sp`). */
const WIDTH: Record<string, number> = { A: .644, B: .64, C: .532, D: .673, E: .516, F: .5, G: .59, H: .697, I: .302, J: .383, K: .668, L: .482, M: .779, N: .688, O: .709, P: .582, Q: .709, R: .608, S: .507, T: .503, U: .686, V: .6, W: .895, X: .57, Y: .533, Z: .459, 'Ą': .644, 'Ć': .532, 'Ę': .516, 'Ł': .5, 'Ń': .688, 'Ó': .709, 'Ś': .507, 'Ź': .459, 'Ż': .459, '0': .611, '1': .4, '2': .467, '3': .464, '4': .563, '5': .492, '6': .534, '7': .462, '8': .54, '9': .534, '!': .275, '?': .428, '+': .54, '-': .325, '.': .257, ',': .257, ':': .257, '/': .432, '%': .796, '&': .631, '#': .54, "'": .203, ' ': .32 }

const TILT = [-6, 4, -3, 7, -5, 3, -8, 5]
const LIFT = [0, -5, 4, -2, 6, -4, 2, -6]
const SIZE = [1, 1.1, 0.95, 1.14, 0.93, 1.06, 1, 1.1]
/** c0 cream, c1 --pop, c2 --acc, c3 white with pink dots; k0 to k3 with q0 to q3 are the cut-out newspaper letters */
const TONES = ['c1', 'c0', 'c0', 'c2', 'c0', 'c1', 'c0', 'c0']
const CUT = ['k0 q0', 'k1 q1', 'k2 q2', 'k0 q3', 'k1 q0', 'k3 q1', 'k1 q2', 'k0 q3']

export const fitWord = (text: string, max: number, target: number, pad = 0) =>
  Math.max(16, Math.min(max, Math.floor(target / [...text.toUpperCase()].reduce((sum, ch) => sum + (WIDTH[ch] ?? 0.6) + pad, 0))))

/**
 * One word of lettering: every letter has its own tilt, lift, size and colour. All big titles, WYGRANA, LEVEL UP and
 * the GRAJ button are made of these. Needs <StickerDefs/> once on the page for the outline.
 */
export function WordArt({
  text,
  max,
  width = 9999,
  tones,
  cut = false,
  enter = 'in-a',
  step = 55,
  delay = 0,
  seed = 0,
  tilts,
  lifts,
  className = '',
}: {
  text: string
  /** biggest font size in px */
  max: number
  /** the word shrinks to fit this many px */
  width?: number
  tones?: string[]
  /** letters cut out of a newspaper instead of bubble letters */
  cut?: boolean
  /** in-a, in-b, wave, fall, rise or '' */
  enter?: string
  step?: number
  delay?: number
  seed?: number
  tilts?: number[]
  lifts?: number[]
  className?: string
}) {
  const size = fitWord(text, max, width, cut ? 0.35 : 0)
  const colours = tones ?? (cut ? CUT : TONES)
  return (
    <span aria-hidden className={`wd ${cut ? 'cut' : ''} ${enter} ${className}`} style={{ fontSize: size }}>
      {[...text].map((ch, k) => {
        const j = k + seed
        const style = {
          rotate: `${tilts ? tilts[k % tilts.length] : TILT[j % 8]}deg`,
          translate: `0 ${Math.round(((lifts ? lifts[k % lifts.length] : LIFT[j % 8]) * size) / 100)}px`,
          scale: String(cut ? 1 : SIZE[j % 8]),
          animationDelay: `${delay + k * step}ms`,
        } as CSSProperties
        return (
          <span key={k} className={`L ${ch === ' ' ? 'sp' : colours[j % colours.length]}`} style={style}>
            <span className="Li">{ch}</span>
          </span>
        )
      })}
    </span>
  )
}
