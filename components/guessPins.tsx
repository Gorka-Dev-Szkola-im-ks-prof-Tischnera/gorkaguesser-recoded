'use client'

import { useId } from 'react'
import { getPin } from '@/components/pins/catalog'
import './pins/pins.css'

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
   app/globals.css, plus components/pins/pins.css for the season pins). The
   global `prefers-reduced-motion` block and the in-app "mniej ruchu" switch
   both work by collapsing CSS animations, so an effect driven from a rAF loop
   would ignore both. Every season pin's resting state (no animation at all)
   is its finished drawing, so a collapsed animation shows the whole picture.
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

/* The registry itself is plain data in components/pins/catalog.ts, so seeds
   and server code can read it without pulling in this client module or its
   CSS. Re-exported here for the callers that already import it from here. */
export { PINS, PIN_KEYS, getPin, type PinSpec } from '@/components/pins/catalog'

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

// ── Season "Plan lekcji" ────────────────────────────────────────────────────
/* Six school pins. Each one's resting state, with no animation running, is
   its finished drawing; every animation below leaves that picture and comes
   back to it, so the collapsed animations of reduced motion show the whole
   thing. Lines that are written on carry `pathLength={1}`, so one set of
   dash keyframes (components/pins/pins.css) draws any of them. Drawn lines
   sit on an underlay (the tint's second colour, or white) so they read on
   the pale floor plans and on a dark shop card alike. */

const INK = '#141118'

/** Inline timing for a one-shot class, so the strokes of one drawing can
 *  follow each other. */
const after = (delay: number, duration?: number): React.CSSProperties => ({
  animationDelay: `${delay}s`,
  ...(duration ? { animationDuration: `${duration}s` } : null),
})

/* Kreda. A chalk ring round the guess, the way a teacher circles the answer on
   the board: a hand-drawn loop that overshoots its own start, laid on a smear
   of blackboard green so white chalk still reads on a white plan. A second,
   thinner loop is wiped and traced again every few seconds, and the stub of
   chalk lies where it was put down. */
function Kreda({ a, b, drop }: PinDecorProps) {
  const loop = 'M 71 60 C 76 72 66 92 48 93 C 30 94 24 80 27 68 C 30 54 44 46 58 48 C 68 50 74 57 73 66'
  const again = 'M 30 75 C 26 61 38 48 54 48.5 C 70 49 77.5 62 73.5 75 C 69.5 88 54 95 41 91.5 C 31.5 88.5 27.5 81 29.5 73'
  const draw = drop ? 'gg-pin-draw' : undefined
  const drawAt = drop ? after(0.12, 0.6) : undefined
  return (
    <>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={loop} pathLength={1} stroke={b} strokeOpacity={0.85} strokeWidth={6.5} className={draw} style={drawAt} />
        <path d={loop} pathLength={1} stroke={a} strokeWidth={3} className={draw} style={drawAt} />
        <g className={drop ? 'gg-pin-appear' : undefined} style={drop ? after(0.75) : undefined}>
          <path d={again} pathLength={1} stroke={b} strokeOpacity={0.7} strokeWidth={4.4} className="gg-pin-retrace" />
          <path d={again} pathLength={1} stroke={a} strokeOpacity={0.85} strokeWidth={1.7} className="gg-pin-retrace" />
        </g>
      </g>
      {/* The stick, put down beside the ring, and two crumbs off its end. */}
      <g className={drop ? 'gg-pin-appear' : undefined} style={drop ? after(0.5) : undefined}>
        <g transform="rotate(-28 71 86)">
          <rect x={63} y={83.6} width={16} height={4.8} rx={2.4} fill={a} stroke={INK} strokeWidth={1} />
          <path d="M 75.5 84 v 4" stroke={INK} strokeOpacity={0.3} strokeWidth={0.8} />
        </g>
        <path d="M 60.5 92.4 l 1.8 -1.1 l 1 1.5 l -2 0.8 Z M 57.6 95.6 l 1.2 -0.7 l 0.7 1.1 l -1.2 0.6 Z" fill={a} stroke={b} strokeWidth={0.6} strokeLinejoin="round" />
      </g>
    </>
  )
}

/* Cyrkiel. The pin is the compass needle: the other leg, a pencil clamped at
   its end, swings round the guess and draws a graphite circle. Arm and line
   share one timeline, so the pencil point is always where the line ends. At
   rest the circle is closed and the arm lies to the lower right. */
function Cyrkiel({ a, b }: PinDecorProps) {
  const R = 24
  const circle = `M ${TX} ${TY - R} A ${R} ${R} 0 0 1 ${TX} ${TY + R} A ${R} ${R} 0 0 1 ${TX} ${TY - R}`
  const y = (d: number) => TY - d
  return (
    <g transform={`rotate(135 ${TX} ${TY})`}>
      <g fill="none" strokeLinecap="round">
        <path d={circle} pathLength={1} stroke="#ffffff" strokeOpacity={0.75} strokeWidth={3.6} className="gg-pin-cyrkiel-line" />
        <path d={circle} pathLength={1} stroke={b} strokeWidth={1.7} className="gg-pin-cyrkiel-line" />
      </g>
      <g className="gg-pin-cyrkiel-arm" style={AT_TIP} strokeLinejoin="round">
        {/* The leg, from the needle out to the pencil clamp. */}
        <path
          d={`M ${TX - 2} ${y(2)} L ${TX + 2} ${y(2)} L ${TX + 1.5} ${y(R - 8)} L ${TX - 1.5} ${y(R - 8)} Z`}
          fill="#cfd6de" stroke={INK} strokeWidth={1}
        />
        {/* The knurled grip over the hinge. */}
        <rect x={TX - 3.8} y={y(15.5)} width={7.6} height={5.6} rx={1.4} fill={b} stroke={INK} strokeWidth={1} />
        <path
          d={`M ${TX - 2} ${y(14.4)} v 3.4 M ${TX} ${y(14.4)} v 3.4 M ${TX + 2} ${y(14.4)} v 3.4`}
          stroke="#ffffff" strokeOpacity={0.55} strokeWidth={0.7}
        />
        {/* The pencil: yellow body, bare wood, graphite point on the line. */}
        <path d={`M ${TX - 2.7} ${y(R - 9)} h 5.4 v -4.6 h -5.4 Z`} fill={a} stroke={INK} strokeWidth={1} />
        <path d={`M ${TX - 2.7} ${y(R - 4.4)} L ${TX + 2.7} ${y(R - 4.4)} L ${TX} ${y(R)} Z`} fill="#f0cf9a" stroke={INK} strokeWidth={1} />
        <path d={`M ${TX - 1.1} ${y(R - 1.7)} L ${TX + 1.1} ${y(R - 1.7)} L ${TX} ${y(R)} Z`} fill={b} />
      </g>
    </g>
  )
}

/* Kolba. A conical flask knocked over beside the guess and what it held
   spreading round the tip: a lime puddle that keeps bubbling, with fumes
   curling off its edges. On the landing frame the spill runs out of the
   flask's mouth. */
function Kolba({ a, b, drop }: PinDecorProps) {
  const bubbles = [
    [63, 75, 2.6, 0], [43, 80, 2.1, 0.7], [69, 69.5, 1.7, 1.3], [54, 83, 1.5, 0.35],
  ] as const
  const fumes = [
    ['M 72 64 c -3 -3 2.5 -5 0 -8 c -2.5 -3 2 -5 0 -8', 0],
    ['M 31 68 c 3 -3 -2.5 -5 0 -8 c 2.5 -3 -2 -5 0 -8', 1.5],
  ] as const
  return (
    <>
      <g className={drop ? 'gg-pin-spill' : undefined}>
        <path
          d="M 33 71 C 33 64 40 61 47 63.5 C 53 59 64 59.5 70 64 C 77.5 68 77 77.5 70.5 80.5 C 66.5 87.5 55 88 49 84.5 C 42 88.5 33 85.5 33.5 79 C 30.5 77.5 30.5 73 33 71 Z"
          fill={a} fillOpacity={0.92} stroke={b} strokeWidth={1.5} strokeLinejoin="round"
        />
        <path d="M 40 68 q 6 -3 12 -1.4 M 64 66.5 q 4 1 5.5 3.5" fill="none" stroke="#ffffff" strokeOpacity={0.75} strokeWidth={1.3} strokeLinecap="round" />
      </g>
      {bubbles.map(([x, y, r, delay]) => (
        <circle
          key={`${x}-${y}`}
          cx={x} cy={y} r={r}
          fill="#ffffff" fillOpacity={0.35} stroke={b} strokeWidth={0.9}
          className="gg-pin-bubble" style={after(delay)}
        />
      ))}
      {fumes.map(([d, delay]) => (
        <g key={d} className="gg-pin-fume" style={after(delay)} fill="none" strokeLinecap="round">
          <path d={d} stroke={b} strokeOpacity={0.45} strokeWidth={3.2} />
          <path d={d} stroke={a} strokeWidth={1.6} />
        </g>
      ))}
      {/* The flask on its side: base out to the left, mouth in the puddle,
          the dregs settled along its lower wall. */}
      <g transform="rotate(-14 30 72)" strokeLinejoin="round">
        <path
          d="M 21 62.5 L 21 81.5 Q 21 83 22.5 82.6 L 32 76 L 37 76 L 37 77.4 L 39.4 77.4 L 39.4 66.6 L 37 66.6 L 37 68 L 32 68 L 22.5 61.4 Q 21 61 21 62.5 Z"
          fill="#e9fbff" fillOpacity={0.88} stroke={INK} strokeWidth={1.3}
        />
        <path d="M 22.4 75.6 L 22.4 81 L 30.4 75.6 Z" fill={a} />
        <path d="M 24.5 65.5 v 3.6 M 27.5 64.2 v 2.6" stroke={INK} strokeOpacity={0.4} strokeWidth={0.8} />
      </g>
    </>
  )
}

/* Koszykówka. The guess goes through the hoop: an orange rim round the tip and
   a net hanging under it that swishes when the pin lands and keeps swaying,
   with the ball come to rest beside it. */
function Koszykowka({ a, b, drop }: PinDecorProps) {
  const RX = 18
  const RY = 6
  const MID = [14, 80.5] as const
  const BOT = [10, 90.5] as const
  const N = 8
  const pt = ([rx, cy]: readonly [number, number], t: number, ry = 2.4) =>
    `${(TX - rx * Math.cos(t)).toFixed(2)} ${(cy + ry * Math.sin(t)).toFixed(2)}`
  const rim = (t: number) => `${(TX - RX * Math.cos(t)).toFixed(2)} ${(TY + RY * Math.sin(t)).toFixed(2)}`
  const step = Math.PI / N
  let mesh = ''
  for (let i = 0; i <= N; i++) {
    const t = i * step
    for (const side of [-0.5, 0.5]) {
      const tm = t + side * step
      if (tm < 0 || tm > Math.PI) continue
      mesh += `M ${rim(t)} L ${pt(MID, tm)} L ${pt(BOT, t)} `
    }
  }
  const bottom = `M ${pt(BOT, 0)} A ${BOT[0]} 2.4 0 0 1 ${pt(BOT, Math.PI)}`
  return (
    <>
      {/* The back of the rim, under everything. */}
      <path d={`M ${TX - RX} ${TY} A ${RX} ${RY} 0 0 1 ${TX + RX} ${TY}`} fill="none" stroke={b} strokeWidth={2.6} />
      <g className={drop ? 'gg-pin-swish' : undefined} style={AT_TIP}>
        <g className="gg-pin-net" style={AT_TIP} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={`${mesh} ${bottom}`} stroke={INK} strokeOpacity={0.7} strokeWidth={2.5} />
          <path d={`${mesh} ${bottom}`} stroke="#ffffff" strokeWidth={1.1} />
        </g>
      </g>
      {/* The front of the rim. */}
      <path d={`M ${TX - RX} ${TY} A ${RX} ${RY} 0 0 0 ${TX + RX} ${TY}`} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <path d={`M ${TX - RX} ${TY} A ${RX} ${RY} 0 0 0 ${TX + RX} ${TY}`} fill="none" stroke={a} strokeWidth={3} strokeLinecap="round" />
      {/* The ball, with its seams, bounced to a stop on the landing frame. */}
      <g className={drop ? 'gg-pin-bounce' : undefined}>
        <circle cx={29} cy={88} r={6} fill={a} stroke={INK} strokeWidth={1.2} />
        <path
          d="M 23 88 h 12 M 29 82 v 12 M 24.8 83.6 q 3 4.4 0 8.8 M 33.2 83.6 q -3 4.4 0 8.8"
          fill="none" stroke={b} strokeWidth={0.9}
        />
      </g>
    </>
  )
}

/* Samolocik. A paper plane flying circuits round the guess, low over the plan:
   the orbit is tilted into an ellipse, and a dashed trail follows the plane.
   At rest it is caught on the lower left of its circuit. */
function Samolocik({ a, b }: PinDecorProps) {
  const R = 27
  const py = TY - R
  return (
    <g transform={`matrix(1 0 0 0.62 0 ${(TY * 0.38).toFixed(2)})`}>
      <g transform={`rotate(220 ${TX} ${TY})`}>
        <g className="gg-pin-orbit" style={AT_TIP}>
          <path d={arc(-60, R, 100)} fill="none" stroke="#ffffff" strokeOpacity={0.7} strokeWidth={3.6} strokeLinecap="round" />
          <path d={arc(-60, R, 100)} fill="none" stroke={b} strokeWidth={1.8} strokeDasharray="3.4 3" strokeLinecap="round" />
          {/* The plane, nose first along the circuit. */}
          <g strokeLinejoin="round">
            <path d={`M ${TX + 10} ${py} L ${TX - 8} ${py - 8} L ${TX - 3.5} ${py} L ${TX - 8} ${py + 8} Z`} fill={a} stroke={INK} strokeWidth={1.3} />
            <path d={`M ${TX + 10} ${py} L ${TX - 3.5} ${py} L ${TX - 8} ${py + 8} Z`} fill={b} fillOpacity={0.22} />
            <path d={`M ${TX + 10} ${py} L ${TX - 3.5} ${py}`} stroke={b} strokeWidth={1} />
          </g>
        </g>
      </g>
    </g>
  )
}

/* Szóstka. The top mark, in the teacher's red pen, right under the guess: a
   "6" with a plus, underlined, and every few seconds underlined once more.
   On the landing frame it is written stroke by stroke. The cream halo under
   the ink keeps it legible on a dark card. */
function Szostka({ a, b, drop }: PinDecorProps) {
  const strokes = [
    ['M 55.5 77 C 52 74.5 46.5 75.5 45.2 82 C 44.2 87.5 45.5 93 50.5 93 C 55 93 56.5 89.5 56 86.5 C 55.5 83.5 52.5 82 49.8 82.6 C 47 83.2 45.6 85.5 45.3 87.5', 0.25, 0.5],
    ['M 58.8 79 h 6.4 M 62 75.8 v 6.4', 0.8, 0.25],
    ['M 40.5 96.5 C 47 95 56 95 62.5 96', 1.05, 0.3],
  ] as const
  const again = 'M 42.5 99.5 C 49 98.5 55 98.5 60.5 99.2'
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {strokes.map(([d, delay, duration]) => (
        <g key={d}>
          <path d={d} pathLength={1} stroke={b} strokeOpacity={0.9} strokeWidth={4.8} className={drop ? 'gg-pin-draw' : undefined} style={drop ? after(delay, duration) : undefined} />
          <path d={d} pathLength={1} stroke={a} strokeWidth={2.3} className={drop ? 'gg-pin-draw' : undefined} style={drop ? after(delay, duration) : undefined} />
        </g>
      ))}
      <g className={drop ? 'gg-pin-appear' : undefined} style={drop ? after(1.4) : undefined}>
        <path d={again} pathLength={1} stroke={b} strokeOpacity={0.9} strokeWidth={4.2} className="gg-pin-reunderline" />
        <path d={again} pathLength={1} stroke={a} strokeWidth={1.9} className="gg-pin-reunderline" />
      </g>
    </g>
  )
}

const DECOR: Record<string, (p: PinDecorProps) => React.ReactElement> = {
  compass: Compass,
  sonar: Sonar,
  meteor: Meteor,
  kreda: Kreda,
  cyrkiel: Cyrkiel,
  kolba: Kolba,
  koszykowka: Koszykowka,
  samolocik: Samolocik,
  szostka: Szostka,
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
