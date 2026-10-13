'use client'

import { useId } from 'react'

/* ───────────────────────────────────────────────────────────────────────────
   Guess pins: what happens around the pin the player drops on the floor plan.

   This is the first cosmetic class that shows up during play rather than on a
   profile page, so it earns its own rules on top of the ones frames follow
   (components/avatarFrames.tsx):

   - It never covers more ground than the pulse ring it replaces. The default
     `PulseRing` is 56 px around a 36 px pin; nothing here reaches past that.
     A pin that hides the plan, or a rival's pin on the versus result map, is a
     worse pin no matter how good it looks.
   - It draws BEHIND the pin art, never over it. The pin tip marks a
     coordinate; an effect that obscures it is lying about where the guess was.
   - One subject each, like frames: a compass rose with a swinging bearing, a
     radar sweep over expanding pings, a meteor's dust and embers. No recoloured
     copies — that is what `PINS` holding nothing but a tint is there to
     discourage.

   Geometry is one 100×100 viewBox with the pin's TIP at (50, 70) and its head
   at (50, 34), so the same numbers work at 34 px on the versus result map and
   at 36 px in the game drawer. The box is mounted by anchoring that tip onto
   the pin's own tip, so the effect follows the pin at any size.

   Motion is CSS only (`gg-pin-*` and the `gg-fx-*` frames already in
   app/globals.css). The global `prefers-reduced-motion` block and the in-app
   "mniej ruchu" switch both work by collapsing CSS animations, so an effect
   driven from a rAF loop would ignore both.
   ─────────────────────────────────────────────────────────────────────────── */

// ── Geometry ────────────────────────────────────────────────────────────────

/** viewBox side. */
export const PIN_VIEWBOX = 100
/** The pin's tip: the coordinate the guess actually marks. */
const TX = 50
const TY = 70
/** The pin's head, for anything that happens up where the art is thickest. */
const HX = 50
const HY = 34

/** Rotation about the pin's tip. */
const AT_TIP: React.CSSProperties = { transformOrigin: `${TX}px ${TY}px`, transformBox: 'view-box' }

/** Polar → cartesian about the tip, with 0° at twelve o'clock. */
function xy(deg: number, r: number): [number, number] {
  const a = (deg - 90) * (Math.PI / 180)
  return [TX + r * Math.cos(a), TY + r * Math.sin(a)]
}
const at = (deg: number, r: number) => xy(deg, r).map((n) => n.toFixed(2)).join(' ')

/** A pie slice standing on the tip, `sweep` degrees wide. */
const wedge = (deg: number, r: number, sweep: number) =>
  `M ${TX} ${TY} L ${at(deg - sweep / 2, r)} A ${r} ${r} 0 0 1 ${at(deg + sweep / 2, r)} Z`

/** A radial tick between two radii. */
const tick = (deg: number, from: number, to: number) => `M ${at(deg, from)} L ${at(deg, to)}`

/** An arc of the circle at radius `r`, `sweep` degrees wide, centred on `deg`. */
const arc = (deg: number, r: number, sweep: number) =>
  `M ${at(deg - sweep / 2, r)} A ${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${at(deg + sweep / 2, r)}`

/** A triangle standing at radius `r`, tip pointing outward. */
const point = (deg: number, r: number, len: number, spread: number) =>
  `M ${at(deg - spread, r)} L ${at(deg, r + len)} L ${at(deg + spread, r)} Z`

// ── The registry ────────────────────────────────────────────────────────────

export interface PinSpec {
  /** The decor's two colours: bright first, deep second. */
  tint: readonly [string, string]
}

/**
 * Every pin effect the app knows. The key IS the drawing, on purpose: there is
 * no `decor` field to point two entries at one renderer, because two pins that
 * differ only in hue are the mistake this class was built to avoid.
 */
export const PINS: Record<string, PinSpec> = {
  compass: { tint: ['#fde68a', '#b45309'] },
  sonar:   { tint: ['#a5f3fc', '#0e7490'] },
  meteor:  { tint: ['#fdba74', '#b91c1c'] },
}

/** Every pin key the app knows, for seeds and admin tooling. */
export const PIN_KEYS = Object.keys(PINS)

export function getPin(effect?: string | null): PinSpec | null {
  if (!effect) return null
  return PINS[effect] ?? null
}

// ── Decor ───────────────────────────────────────────────────────────────────

interface PinDecorProps {
  /** Unique prefix for gradient ids — one pin's defs must not steal another's. */
  id: string
  /** Bright colour. */
  a: string
  /** Deep colour. */
  b: string
  /** True on the frame the pin lands, for a one-shot arrival flourish. */
  drop: boolean
}

/* Compass. A rose lying on the plan under the pin, and a single bearing marker
   riding its outer band: the rose stays put and the bearing swings, which is
   the way round a compass actually works. The pin covers the rose's middle, so
   everything that has to read sits on the band outside it. */
function Compass({ a, b }: PinDecorProps) {
  return (
    <>
      <circle cx={TX} cy={TY} r={26} fill="none" stroke={b} strokeOpacity={0.75} strokeWidth={2} />
      <circle cx={TX} cy={TY} r={19.5} fill="none" stroke={a} strokeOpacity={0.4} strokeWidth={1.2} />
      {Array.from({ length: 16 }, (_, i) => {
        const cardinal = i % 4 === 0
        return (
          <path
            key={i}
            d={tick(i * 22.5, cardinal ? 19.5 : 22.5, 26)}
            stroke={cardinal ? a : b}
            strokeOpacity={cardinal ? 0.85 : 0.6}
            strokeWidth={cardinal ? 2 : 1.2}
            strokeLinecap="round"
          />
        )
      })}
      {/* The bearing. Rotated about the tip so it rides the band instead of
          spinning about its own middle, which would just wobble it in place. */}
      <g className="gg-pin-swing" style={AT_TIP}>
        <path d={point(0, 21, 7, 4.2)} fill={a} stroke={b} strokeWidth={0.8} />
        <path d={point(180, 21, 4.5, 3)} fill={b} fillOpacity={0.85} />
      </g>
    </>
  )
}

/* Sonar. Three rings leaving the tip on a stagger under one continuous sweep,
   inside a square reticle. The expanding rings are the point: a single ring is
   what every pin already had. */
function Sonar({ id, a, b, drop }: PinDecorProps) {
  return (
    <>
      <defs>
        <radialGradient id={`${id}s`} gradientUnits="userSpaceOnUse" cx={TX} cy={TY} r={27}>
          <stop offset="0" stopColor={a} stopOpacity={0.5} />
          <stop offset="0.75" stopColor={a} stopOpacity={0.22} />
          <stop offset="1" stopColor={a} stopOpacity={0} />
        </radialGradient>
      </defs>

      <circle cx={TX} cy={TY} r={27} fill="none" stroke={b} strokeOpacity={0.55} strokeWidth={1.4} />

      {[0, 1, 2].map((i) => (
        <circle
          key={i}
          cx={TX} cy={TY} r={27}
          fill="none" stroke={a} strokeWidth={2.2}
          className="gg-pin-ping"
          style={{ ...AT_TIP, animationDelay: `${(i * 0.62 - (drop ? 0 : 0.3)).toFixed(2)}s` }}
        />
      ))}

      {/* The sweep, bright at its leading edge and gone by its trailing one. */}
      <g className="gg-fx-turn" style={AT_TIP}>
        <path d={wedge(0, 27, 46)} fill={`url(#${id}s)`} />
        <path d={tick(22, 0, 27)} stroke={a} strokeOpacity={0.8} strokeWidth={1.6} strokeLinecap="round" />
      </g>

      {[0, 90, 180, 270].map((deg) => (
        <path
          key={deg}
          d={tick(deg, 27, 32)}
          stroke={a} strokeOpacity={0.9} strokeWidth={2} strokeLinecap="round"
        />
      ))}
    </>
  )
}

/* Meteor. The pin arrives: a streak down to the head, a shock ring at the tip,
   then it settles into a scorched crater with embers peeling off it. The streak
   and the shock are one-shot and only on arrival — a meteor that keeps landing
   is a loop, not an entrance. */
function Meteor({ id, a, b, drop }: PinDecorProps) {
  const embers = [
    [-11, 0], [-6, 0.5], [-2, 0.95], [3, 0.25], [7, 0.7], [11, 0.4], [14, 1.1],
  ] as const
  /* Cracks running out of the impact, at uneven angles and lengths. Nothing
     else on the roster breaks the ground, and this is the legendary: it has to
     carry the most weight of the three, not the least. */
  const cracks: [number, number, number][] = [
    [28, 13, 27], [96, 15, 25], [163, 12, 29], [214, 14, 24], [292, 13, 28], [331, 16, 22],
  ]

  return (
    <>
      <defs>
        <linearGradient id={`${id}t`} gradientUnits="userSpaceOnUse" x1={HX - 40} y1={HY - 50} x2={HX} y2={HY}>
          <stop offset="0" stopColor={a} stopOpacity={0} />
          <stop offset="0.7" stopColor={a} stopOpacity={0.75} />
          <stop offset="1" stopColor="#fffbeb" stopOpacity={0.95} />
        </linearGradient>
        {/* The scorched ground right under the pin, still hot. */}
        <radialGradient id={`${id}c`}>
          <stop offset="0%" stopColor="#fffbeb" stopOpacity={0.5} />
          <stop offset="45%" stopColor={a} stopOpacity={0.3} />
          <stop offset="100%" stopColor={b} stopOpacity={0} />
        </radialGradient>
      </defs>

      <circle cx={TX} cy={TY} r={20} fill={`url(#${id}c)`} className="gg-fx-ember-glow" />

      {cracks.map(([deg, from, to], i) => (
        <path
          key={deg}
          d={tick(deg, from, to)}
          stroke={b} strokeOpacity={0.85} strokeWidth={i % 2 ? 1.4 : 2.2} strokeLinecap="round"
        />
      ))}

      {/* Crater: two broken arcs, not a circle. A clean circle reads as a ring. */}
      <path d={arc(214, 24, 150)} fill="none" stroke={b} strokeOpacity={0.95} strokeWidth={3.6} strokeLinecap="round" />
      <path d={arc(40, 16.5, 104)} fill="none" stroke={a} strokeOpacity={0.75} strokeWidth={2.4} strokeLinecap="round" />
      <circle
        cx={TX} cy={TY} r={26} fill="none" stroke={a} strokeOpacity={0.5} strokeWidth={1.8}
        className="gg-fx-breathe"
      />

      {embers.map(([dx, delay], i) => (
        <path
          key={i}
          d={`M ${TX + dx} ${TY - 5} l 2 -4 l 2 4 l -2 4 Z`}
          fill={i % 3 === 0 ? '#fffbeb' : a}
          className="gg-fx-rise"
          style={{ animationDelay: `${delay}s`, animationDuration: `${(1.6 + i * 0.19).toFixed(2)}s` }}
        />
      ))}

      {drop && (
        <>
          <path d={`M ${HX} ${HY} L ${HX - 42} ${HY - 52} L ${HX - 27} ${HY - 56} Z`} fill={`url(#${id}t)`} className="gg-pin-streak" />
          <circle
            cx={TX} cy={TY} r={26} fill="none" stroke="#fffbeb" strokeWidth={3}
            className="gg-pin-shock" style={AT_TIP}
          />
        </>
      )}
    </>
  )
}

const DECOR: Record<string, (p: PinDecorProps) => React.ReactElement> = {
  compass: Compass,
  sonar: Sonar,
  meteor: Meteor,
}

/**
 * The effect layer for one guess pin, drawn behind the pin art.
 *
 * `width` / `height` are the pin image's own box in px. The SVG is 2.6× the
 * width and is positioned by anchoring the viewBox's TIP onto (width / 2,
 * height) — the bottom centre of that box, which is the coordinate the guess
 * marks, because the wrapper around the pin is translated `-50%, -100%`. Mount
 * this as a SIBLING before the pin image, inside that same wrapper.
 *
 * Pass the box, not the artwork. `pin-you.png` is a SQUARE image with the pin
 * drawn inside it, so a caller that sets only a width gets a square box
 * (height = width) while one that sets both gets the taller box with the art
 * letterboxed by `object-contain`. Handing this the artwork's own proportions
 * instead of the box's puts the effect below the coordinate.
 */
export function GuessPinDecor({
  effect,
  width = 36,
  height = 46,
  drop = false,
}: {
  effect?: string | null
  width?: number
  height?: number
  drop?: boolean
}) {
  const id = useId().replace(/:/g, '')
  const spec = getPin(effect)
  if (!spec) return null

  const Draw = DECOR[effect as string]
  if (!Draw) return null

  const box = width * 2.6
  const [a, b] = spec.tint

  return (
    <svg
      viewBox={`0 0 ${PIN_VIEWBOX} ${PIN_VIEWBOX}`}
      width={box}
      height={box}
      aria-hidden
      focusable="false"
      className="pointer-events-none absolute"
      style={{
        left: width / 2 - (box * TX) / PIN_VIEWBOX,
        top: height - (box * TY) / PIN_VIEWBOX,
        overflow: 'visible',
      }}
    >
      <Draw id={id} a={a} b={b} drop={drop} />
    </svg>
  )
}
