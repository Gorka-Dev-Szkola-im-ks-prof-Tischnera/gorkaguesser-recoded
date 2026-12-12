import {
  C, R, ORIGIN, SELF, pivot, xy, at, arc, band, ring, roundRect, splat, smooth, HOLE,
} from './geometry'
import { Die, INK, inkW, type DecorProps } from './sticker'

/* ───────────────────────────────────────────────────────────────────────────
   School objects, part one: PE, chemistry, geography, maths, biology, IT,
   music and art. Each renderer draws the object itself around the avatar, in
   the die-cut sticker style of `sticker.tsx`; the motion is the thing the
   object actually does (a net swishing, liquid bubbling, a compass drawing).
   Keyframes: components/frames/frames.css.
   ─────────────────────────────────────────────────────────────────────────── */

const f2 = (n: number) => n.toFixed(2)

/* ── Koszykówka ──────────────────────────────────────────────────────────────
   The avatar is the ball. Its leather is the band, with the seams crossing it
   the way they meet the edge of a real ball (straight at the four poles,
   curved between), and it is dropping through a hoop: only the front of the
   rim is drawn, so the ball reads as inside it, and the net swishes. */
export function Hoop({ dense }: DecorProps) {
  const r2 = dense ? 61 : 63
  const w = inkW(dense)
  const seams = [0, 90, 180, 270].map((deg) => `M ${at(deg, R)} L ${at(deg, r2)}`)
  /* The two side seams meet the edge at a slant, bowed toward the poles. */
  const curved = [42, 138, 222, 318].map((deg) => {
    const bend = deg < 180 ? (deg < 90 ? -14 : 14) : (deg < 270 ? -14 : 14)
    return `M ${at(deg, R)} Q ${at(deg + bend * 0.6, (R + r2) / 2)} ${at(deg + bend, r2)}`
  })
  const rimY = 121
  const rimX = dense ? 33 : 35
  const netTop = rimY + 3
  const netBottom = 147
  const tops = dense ? [-28, -17, -6, 6, 17, 28] : [-26, -9, 9, 26]
  const bots = tops.map((x) => x * 0.55)
  const net: string[] = []
  tops.forEach((x, i) => {
    net.push(`M ${f2(C + x)} ${netTop} L ${f2(C + bots[i])} ${netBottom}`)
    if (i < tops.length - 1) {
      net.push(`M ${f2(C + x)} ${netTop} L ${f2(C + bots[i + 1])} ${netBottom}`)
      net.push(`M ${f2(C + tops[i + 1])} ${netTop} L ${f2(C + bots[i])} ${netBottom}`)
    }
  })
  net.push(`M ${f2(C + bots[0])} ${netBottom} L ${f2(C + bots[bots.length - 1])} ${netBottom}`)
  const rim = `M ${C - rimX} ${rimY} A ${rimX} ${dense ? 7 : 8} 0 0 0 ${C + rimX} ${rimY}`

  return (
    <>
      {/* The leather starts 2 units out so its cream cut sits on the band, not the photo. */}
      <Die dense={dense} parts={[{ d: ring(R + 2, r2), fill: '#f97316', fillRule: 'evenodd' }]} />
      {/* Ball spin: the seams travel round the band, the leather does not. */}
      <g className="gg-fx-turn-slow" style={ORIGIN}>
        {[...seams, ...curved].map((d, i) => (
          <path key={i} d={d} fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" />
        ))}
      </g>
      <g className="gg-fx-swish" style={pivot(C, netTop)}>
        <path d={net.join(' ')} fill="none" stroke={INK} strokeWidth={w + (dense ? 1.6 : 2)} strokeLinecap="round" />
        <path d={net.join(' ')} fill="none" stroke="#ffffff" strokeWidth={dense ? 1.2 : 1.4} strokeLinecap="round" />
      </g>
      <path d={rim} fill="none" stroke={INK} strokeWidth={dense ? 6.4 : 7.4} strokeLinecap="round" />
      <path d={rim} fill="none" stroke="#ff4d1a" strokeWidth={dense ? 3.4 : 4} strokeLinecap="round" />
      {dense && (
        /* Two speed streaks above the ball: it is falling, not parked. */
        <g className="gg-fx-breathe">
          <Die dense={dense} parts={[{ d: arc(340, 67, 14) }, { d: arc(20, 67, 14) }]} />
        </g>
      )}
    </>
  )
}

/* ── Kolba ───────────────────────────────────────────────────────────────────
   A round-bottomed flask with the avatar inside: the glass is the band, the
   neck rises off the top, and a lime reagent fills the bottom of the bulb and
   bubbles. The liquid sloshes inside a clip of the glass, so it never leaves
   the flask however it moves. */
export function Flask({ id, dense }: DecorProps) {
  const r2 = dense ? 61 : 63
  const nx = dense ? 9 : 11 // neck half-width
  const ny = C - Math.sqrt(r2 * r2 - nx * nx)
  const glass =
    `M ${C - nx} ${f2(ny)} V 7 H ${C - nx - 3.5} V 1.5 H ${C + nx + 3.5} V 7 H ${C + nx} V ${f2(ny)} ` +
    `A ${r2} ${r2} 0 1 1 ${C - nx} ${f2(ny)} Z ${HOLE(R + 2)}`
  const level = dense ? 97 : 99
  const wave = `M -10 ${level} Q 12 ${level - 4} 35 ${level} T 80 ${level} T 125 ${level} T 170 ${level} V 160 H -10 Z`
  const bubbles: [number, number, number][] = dense
    ? [[214, 56.5, 2.4], [228, 58, 1.6], [146, 56, 2.2], [132, 57.5, 1.5], [180, 57, 1.9]]
    : [[218, 57.5, 3], [142, 57.5, 3]]
  return (
    <>
      <defs>
        <clipPath id={`${id}g`}>
          <path d={glass} clipRule="evenodd" />
        </clipPath>
      </defs>
      <Die dense={dense} parts={[{ d: glass, fill: '#e0f2fe', fillRule: 'evenodd' }]} />
      <g clipPath={`url(#${id}g)`}>
        <g className="gg-fx-slosh" style={pivot(C, level)}>
          <path d={wave} fill="#a3e635" />
          <path d={wave} fill="none" stroke="#3f6212" strokeWidth={dense ? 1.4 : 2} />
        </g>
        {bubbles.map(([deg, r, s], i) => {
          const [x, y] = xy(deg, r)
          return (
            <circle
              key={i} cx={f2(x)} cy={f2(y)} r={s} fill="#ecfccb" stroke="#3f6212" strokeWidth={dense ? 0.8 : 1.1}
              className="gg-fx-bubble"
              style={{ ...SELF, animationDelay: `${(i * 0.45).toFixed(2)}s` }}
            />
          )
        })}
      </g>
      {/* Glass glare: one long highlight on the shoulder, one on the neck. */}
      <path d={arc(306, r2 - 4, 40)} fill="none" stroke="#ffffff" strokeWidth={dense ? 2.4 : 3} strokeLinecap="round" />
      {dense && <path d={`M ${C - nx + 3.5} 10 V ${f2(ny + 2)}`} stroke="#ffffff" strokeWidth={1.8} strokeLinecap="round" />}
      {/* Redraw the ink over the liquid so the glass edge stays crisp. */}
      <path d={glass} fill="none" fillRule="evenodd" stroke={INK} strokeWidth={inkW(dense)} strokeLinejoin="round" />
      {dense && (
        <g>
          {[[C - 3, 9, 2.1, 0], [C + 3.5, 4, 1.5, 0.9]].map(([x, y, s, d], i) => (
            <circle
              key={i} cx={x} cy={y} r={s} fill="#ecfccb" stroke="#3f6212" strokeWidth={0.8}
              className="gg-fx-bubble" style={{ ...SELF, animationDelay: `${d}s`, animationDuration: '2.2s' }}
            />
          ))}
        </g>
      )}
    </>
  )
}

/* ── Globus ──────────────────────────────────────────────────────────────────
   The avatar is the globe. Oceans are the band, continents turn across it,
   and the brass meridian and the stand are what make a ball into a globe: a
   half ring on the axis, tilted 23°, and a foot underneath. */
const LANDS: { deg: number; r: number; s: number; w: number[] }[] = [
  { deg: 20, r: 56, s: 6.5, w: [1, 1.2, 0.8, 1.1, 0.7, 1, 1.25, 0.8] },
  { deg: 85, r: 55.5, s: 5, w: [1, 0.7, 1.15, 0.9, 1.2, 0.8] },
  { deg: 150, r: 56, s: 7, w: [0.9, 1.2, 1, 0.75, 1.15, 0.85, 1.1] },
  { deg: 225, r: 55.5, s: 5.5, w: [1.1, 0.8, 1.2, 0.9, 0.75, 1.05] },
  { deg: 290, r: 56, s: 6.5, w: [1, 1.15, 0.7, 1.2, 0.9, 1, 0.8] },
]
export function Globe({ id, dense }: DecorProps) {
  const r2 = dense ? 61 : 63
  const lands = dense ? LANDS : LANDS.filter((_, i) => i % 2 === 0)
  const tilt = -23
  const mr = dense ? 67 : 69
  return (
    <>
      <defs>
        <clipPath id={`${id}o`}>
          <path d={ring(R + 2, r2)} clipRule="evenodd" />
        </clipPath>
      </defs>
      <Die dense={dense} parts={[{ d: ring(R + 2, r2), fill: '#3b82f6', fillRule: 'evenodd' }]} />
      <g clipPath={`url(#${id}o)`}>
        <g className="gg-fx-turn-vslow" style={ORIGIN}>
          {lands.map((l, i) => {
            const [x, y] = xy(l.deg, l.r + (dense ? 0 : 1))
            return (
              <path
                key={i}
                d={splat(x, y, l.s * (dense ? 1 : 1.35), l.w)}
                fill="#4ade80" stroke="#166534" strokeWidth={dense ? 0.9 : 1.2}
              />
            )
          })}
        </g>
      </g>
      <path d={ring(R + 2, r2)} fill="none" fillRule="evenodd" stroke={INK} strokeWidth={inkW(dense)} />
      {/* The stand: stem and foot, then the meridian that holds the axis. */}
      <Die
        dense={dense}
        parts={[
          { d: `M ${C - 3} 132 H ${C + 3} V 141 H ${C - 3} Z`, fill: '#b45309' },
          { d: roundRect(C - 22, 140.5, 44, 7.5, 3.5), fill: '#d97706' },
          { d: band(180 + tilt, 360 + tilt, mr - 2.6, mr + 2.6), fill: '#facc15' },
          { d: `M ${at(tilt, r2 - 2)} L ${at(tilt, mr + 5)}`, w: dense ? 2.4 : 3.2 },
          { d: `M ${at(180 + tilt, r2 - 2)} L ${at(180 + tilt, mr + 4)}`, w: dense ? 2.4 : 3.2 },
        ]}
      />
      {dense && (
        /* Graduations on the meridian, the detail every school globe has. */
        <g>
          {Array.from({ length: 9 }, (_, i) => {
            const deg = 180 + tilt + 18 + i * 18
            return <path key={i} d={`M ${at(deg, mr - 2.6)} L ${at(deg, mr)}`} stroke={INK} strokeWidth={0.9} />
          })}
        </g>
      )}
    </>
  )
}

/* ── Cyrkiel ─────────────────────────────────────────────────────────────────
   A drafting compass straddling the avatar and walking round it: a knurled
   grip and hinge on top, the needle leg on one side, the lead leg on the
   other, and the pencil line it leaves on the paper behind the lead, fading
   the further back it was drawn. */

/** A tapered bar from (x1, y1) at width w1 to (x2, y2) at width w2. */
function limb(x1: number, y1: number, x2: number, y2: number, w1: number, w2: number) {
  const len = Math.hypot(x2 - x1, y2 - y1)
  const nx = -(y2 - y1) / len
  const ny = (x2 - x1) / len
  return (
    `M ${f2(x1 + (nx * w1) / 2)} ${f2(y1 + (ny * w1) / 2)} L ${f2(x2 + (nx * w2) / 2)} ${f2(y2 + (ny * w2) / 2)} ` +
    `L ${f2(x2 - (nx * w2) / 2)} ${f2(y2 - (ny * w2) / 2)} L ${f2(x1 - (nx * w1) / 2)} ${f2(y1 - (ny * w1) / 2)} Z`
  )
}
const lerp = (p: [number, number], q: [number, number], t: number): [number, number] => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
]

export function Compass({ dense }: DecorProps) {
  const hinge: [number, number] = [C, 10]
  const spread = dense ? 46 : 50
  const foot = R + 8
  const needle = xy(-spread, foot)
  const lead = xy(spread, foot)
  const lw = dense ? 5.6 : 7.6
  const tw = dense ? 2.6 : 3.6
  /* Each leg stops short of the paper; the needle and the lead finish it. */
  const nEnd = lerp(hinge, needle, 0.8)
  const lEnd = lerp(hinge, lead, 0.66)
  const lMid = lerp(hinge, lead, 0.86)
  const trailW = dense ? 2 : 3
  const trail = (from: number, to: number) => arc((from + to) / 2, foot, to - from)
  return (
    <g className="gg-fx-turn" style={{ ...ORIGIN, animationDuration: '10s' }}>
      {/* The circle it is drawing, newest first. Cream underlay so a graphite
          line still reads on a dark page. */}
      <Die
        dense={dense}
        parts={[
          { d: trail(spread - 80, spread), stroke: '#3f3f46', w: trailW },
          { d: trail(spread - 170, spread - 80), stroke: '#3f3f46', w: trailW, opacity: 0.6 },
          ...(dense ? [{ d: trail(spread - 250, spread - 170), stroke: '#3f3f46', w: trailW, opacity: 0.3 }] : []),
        ]}
      />
      <Die
        dense={dense}
        parts={[
          { d: limb(hinge[0], hinge[1], nEnd[0], nEnd[1], lw, tw), fill: '#cbd5e1' },
          { d: `M ${f2(nEnd[0])} ${f2(nEnd[1])} L ${f2(needle[0])} ${f2(needle[1])}`, w: dense ? 1.5 : 2.2 },
          { d: limb(hinge[0], hinge[1], lEnd[0], lEnd[1], lw, tw), fill: '#cbd5e1' },
          /* the lead holder: a short yellow pencil clamped in the leg */
          { d: limb(lEnd[0], lEnd[1], lMid[0], lMid[1], tw + 2.2, tw + 2.2), fill: '#facc15' },
          { d: limb(lMid[0], lMid[1], lead[0], lead[1], tw + 2.2, 0.6), fill: '#f5d0a9' },
          { d: roundRect(C - 3, hinge[1] - 9.5, 6, 8, 1.5), fill: '#ff3d9a' },
          { d: `M ${C - 5.5} ${hinge[1]} a 5.5 5.5 0 1 0 11 0 a 5.5 5.5 0 1 0 -11 0 Z`, fill: '#94a3b8' },
        ]}
      />
      <path d={limb(...lerp(lMid, lead, 0.55), lead[0], lead[1], 1.6, 0.4)} fill="#3f3f46" />
      <circle cx={hinge[0]} cy={hinge[1]} r={1.6} fill={INK} />
      {dense && (
        <path d={`M ${C - 1.3} ${hinge[1] - 8.5} V ${hinge[1] - 3} M ${C + 1.3} ${hinge[1] - 8.5} V ${hinge[1] - 3}`} stroke={INK} strokeWidth={0.8} />
      )}
    </g>
  )
}

/* ── Mikroskop ───────────────────────────────────────────────────────────────
   A lab microscope standing on the right with its arm hugging the avatar and
   the objective aimed at it, as if the avatar were the slide. The tube racks
   up and down to focus; on big avatars a pair of paramecia swim past. */
export function Microscope({ dense }: DecorProps) {
  const aim = 40
  const body = '#f1f5f9'
  const r1 = dense ? 61 : 60
  const r2 = dense ? 69 : 71
  const knob = xy(108, (r1 + r2) / 2)
  /* The tube is drawn upright above the centre and rotated onto its bearing,
     so focusing is a plain translateY in its own frame. */
  const tube: { d: string; fill: string }[] = [
    { d: roundRect(C - 4.2, 12.5, 8.4, 8.5, 1.5), fill: '#94a3b8' }, // objective
    { d: roundRect(C - 6.5, -6, 13, 19, 2), fill: body }, // body tube
    { d: roundRect(C - 5, -15, 10, 9.5, 1.5), fill: INK }, // eyepiece
  ]
  return (
    <>
      <Die
        dense={dense}
        parts={[
          { d: roundRect(96, 135, 46, 11, 3), fill: '#334155' },
          { d: band(58, 150, r1, r2), fill: body },
          { d: `M ${at(58, r1)} L ${at(aim + 2, 80)} L ${at(aim + 11, 82)} L ${at(64, r2)} Z`, fill: body },
        ]}
      />
      <g transform={`rotate(${aim} ${C} ${C})`}>
        <g className="gg-fx-focus">
          <Die dense={dense} parts={tube} />
          {dense && <path d={`M ${C - 6.5} 4 H ${C + 6.5}`} stroke={INK} strokeWidth={1} />}
        </g>
      </g>
      {/* Coarse-focus knob, turning as the tube moves. */}
      <g className="gg-fx-knob" style={pivot(knob[0], knob[1])}>
        <Die
          dense={dense}
          parts={[{ d: `M ${f2(knob[0] - 6)} ${f2(knob[1])} A 6 6 0 1 0 ${f2(knob[0] + 6)} ${f2(knob[1])} A 6 6 0 1 0 ${f2(knob[0] - 6)} ${f2(knob[1])} Z`, fill: '#22c9e0' }]}
        />
        <path d={`M ${f2(knob[0] - 4)} ${f2(knob[1])} H ${f2(knob[0] + 4)}`} stroke={INK} strokeWidth={dense ? 1.4 : 2} strokeLinecap="round" />
      </g>
      {dense && (
        <g>
          {[[16, 92, -30, 0], [34, 132, 25, 1.1]].map(([x, y, rot, delay], i) => (
            <g key={i} transform={`rotate(${rot} ${x} ${y})`}>
              <g className="gg-fx-wriggle" style={{ ...SELF, animationDelay: `${delay}s` }}>
                <path
                  d={smooth([[x - 9, y], [x - 4, y - 3.6], [x + 5, y - 3], [x + 9, y], [x + 4, y + 3.4], [x - 5, y + 3]])}
                  fill="#bbf7d0" stroke={INK} strokeWidth={1.1}
                />
                <circle cx={x + 1} cy={y} r={1.4} fill="#166534" />
                <path d={`M ${x - 9} ${y} l -3 -2 M ${x - 7} ${y - 2.6} l -2 -3 M ${x - 7} ${y + 2.4} l -2 3`} stroke={INK} strokeWidth={0.7} strokeLinecap="round" />
              </g>
            </g>
          ))}
        </g>
      )}
    </>
  )
}

/* ── Klawiatura ──────────────────────────────────────────────────────────────
   Keycaps round the avatar with a space bar under it, typed one after another
   so the press travels round the ring. Labels are real keys a player uses
   (W A S D, G G) and stay upright: a keycap you cannot read is a tile. */
const KEYS: { deg: number; label: string; tone: 'cream' | 'pink' | 'yellow' | 'cyan' }[] = [
  { deg: 0, label: 'G', tone: 'pink' },
  { deg: 36, label: 'G', tone: 'pink' },
  { deg: 72, label: 'E', tone: 'cream' },
  { deg: 108, label: 'D', tone: 'cyan' },
  { deg: 252, label: 'A', tone: 'cyan' },
  { deg: 288, label: 'S', tone: 'cyan' },
  { deg: 324, label: 'W', tone: 'cream' },
]
const KEY_TONES = {
  cream: ['#fdfbf6', '#d6cfc0'],
  pink: ['#ff6fb4', '#c0186e'],
  yellow: ['#ffd02e', '#c9970a'],
  cyan: ['#5ee0f0', '#1597a8'],
} as const
export function Keycaps({ dense }: DecorProps) {
  const s = dense ? 16 : 21
  const keys = dense ? KEYS : KEYS.filter((_, i) => i % 2 === 0 || i === 6)
  const rr = dense ? 63 : 62.5
  const cap = (x: number, y: number, w: number, h: number, tone: keyof typeof KEY_TONES) => {
    const [top, side] = KEY_TONES[tone]
    return [
      { d: roundRect(x, y, w, h, 3), fill: side },
      { d: roundRect(x + 1.8, y + 0.8, w - 3.6, h - 4.6, 2.2), fill: top, w: dense ? 1 : 1.4, bare: true },
    ]
  }
  const space = { x: C - (dense ? 20 : 22), y: dense ? 131 : 129, w: dense ? 40 : 44, h: dense ? 14 : 18 }
  return (
    <>
      {keys.map((k, i) => {
        const [x, y] = xy(k.deg, rr)
        return (
          <g key={i} className="gg-fx-press" style={{ animationDelay: `${(i * 0.32).toFixed(2)}s` }}>
            <Die dense={dense} parts={cap(x - s / 2, y - s / 2, s, s, k.tone)} />
            {dense && (
              <text
                x={f2(x)} y={f2(y - 1.6)} textAnchor="middle" dominantBaseline="central"
                fontFamily="ui-monospace, 'Space Mono', monospace" fontWeight={700} fontSize={8} fill={INK}
              >
                {k.label}
              </text>
            )}
          </g>
        )
      })}
      <g className="gg-fx-press" style={{ animationDelay: `${(keys.length * 0.32).toFixed(2)}s` }}>
        <Die dense={dense} parts={cap(space.x, space.y, space.w, space.h, 'yellow')} />
      </g>
    </>
  )
}

/* ── Słuchawki ───────────────────────────────────────────────────────────────
   Over-ear headphones on the avatar: the band over the top, a cup on each
   side pumping to the beat, and notes leaving the cups. */
function note(x: number, y: number, s: number, double: boolean) {
  const head = (hx: number, hy: number) =>
    `M ${f2(hx - 2.6 * s)} ${f2(hy)} a ${f2(2.6 * s)} ${f2(1.9 * s)} -20 1 0 ${f2(5.2 * s)} 0 a ${f2(2.6 * s)} ${f2(1.9 * s)} -20 1 0 ${f2(-5.2 * s)} 0 Z`
  if (!double) {
    return [
      { d: head(x, y), fill: 'currentColor' },
      { d: `M ${f2(x + 2.3 * s)} ${f2(y - 0.6 * s)} V ${f2(y - 10 * s)} q ${f2(1 * s)} ${f2(3.4 * s)} ${f2(4.4 * s)} ${f2(4.6 * s)}` },
    ]
  }
  return [
    { d: head(x, y), fill: 'currentColor' },
    { d: head(x + 8 * s, y - 2 * s), fill: 'currentColor' },
    { d: `M ${f2(x + 2.3 * s)} ${f2(y - 0.6 * s)} V ${f2(y - 10 * s)} L ${f2(x + 10.3 * s)} ${f2(y - 12 * s)} V ${f2(y - 2.6 * s)}` },
  ]
}
export function Headphones({ dense }: DecorProps) {
  const rb = 64
  const t = dense ? 3.6 : 4.4
  const cupW = dense ? 15 : 18
  const cupH = dense ? 31 : 36
  const cup = (side: 1 | -1) => {
    const cx = C + side * (R + 2 + cupW / 2 + 2.5)
    return [
      { d: roundRect(cx - cupW / 2, C - cupH / 2, cupW, cupH, cupW * 0.42), fill: '#ff3d9a' },
      { d: roundRect(C + side * (R - 1.5) - (side > 0 ? 0 : 6), C - cupH / 2 + 4, 6, cupH - 8, 3), fill: '#27272a' },
    ]
  }
  const notes: [number, number, number, boolean, string][] = dense
    ? [[24, 38, 1, false, '#22c9e0'], [116, 34, 0.9, true, '#ffd02e'], [130, 126, 0.95, false, '#8fd41f']]
    : [[20, 34, 1.35, false, '#22c9e0']]
  return (
    <>
      <Die dense={dense} parts={[{ d: band(252, 108, rb - t, rb + t), fill: '#27272a' }]} />
      <path d={arc(0, rb + t * 0.25, 200)} fill="none" stroke="#ff3d9a" strokeWidth={dense ? 2 : 2.6} strokeLinecap="round" />
      {([-1, 1] as const).map((side) => (
        <g key={side} className="gg-fx-beat" style={{ ...SELF, animationDelay: side > 0 ? '0.3s' : '0s' }}>
          <Die dense={dense} parts={cup(side)} />
          {dense && (
            <path
              d={`M ${C + side * (R + 2 + cupW / 2 + 2.5)} ${C - 7} v 14`}
              stroke="#ffffff" strokeWidth={1.8} strokeLinecap="round"
            />
          )}
        </g>
      ))}
      {notes.map(([x, y, s, dbl, color], i) => (
        <g key={i} className="gg-fx-note" style={{ ...SELF, color, animationDelay: `${(i * 0.7).toFixed(2)}s` }}>
          <Die dense={dense} parts={note(x, y, s, dbl).map((p) => ({ ...p, w: dense ? 1.3 : 1.8 }))} />
        </g>
      ))}
    </>
  )
}

/* ── Paleta ──────────────────────────────────────────────────────────────────
   A wooden painter's palette with the avatar as its thumb hole: dabs of the
   design's six paints round the rim, one brush stroke across the wood, and
   a brush going back for more. */
const PALETTE_OUTLINE: [number, number][] = [
  [0, 71], [30, 72], [60, 73], [90, 72], [120, 71], [150, 70], [180, 70], [200, 68],
  [214, 60], [226, 60], [240, 69], [270, 72], [300, 72], [330, 71],
]
const PAINTS: { deg: number; color: string; w: number[] }[] = [
  { deg: 302, color: '#ff3d9a', w: [1, 1.15, 0.85, 1.1, 0.9, 1.2, 0.8] },
  { deg: 338, color: '#ffd02e', w: [1.1, 0.85, 1.15, 0.9, 1.1, 0.8, 1] },
  { deg: 14, color: '#8fd41f', w: [0.9, 1.15, 1, 0.8, 1.2, 0.95, 1.05] },
  { deg: 50, color: '#22c9e0', w: [1.15, 0.9, 1.05, 1.2, 0.8, 1, 0.9] },
  { deg: 86, color: '#7b2ff2', w: [1, 0.8, 1.2, 0.95, 1.1, 0.85, 1.1] },
  { deg: 124, color: '#ff6b1a', w: [0.85, 1.1, 0.95, 1.2, 0.9, 1.15, 0.9] },
]
export function Palette({ dense }: DecorProps) {
  const board =
    `${smooth(PALETTE_OUTLINE.map(([deg, r]) => xy(deg, dense ? r : r + 1)))} ${HOLE(R + 2)}`
  const paints = dense ? PAINTS : PAINTS.filter((_, i) => i % 2 === 0 || i === 5)
  const ps = dense ? 6 : 8
  /* The brush, drawn along +x from its tip and rotated into the corner. */
  const tip: [number, number] = [103, 126]
  const ang = 36
  const len = dense ? 44 : 46
  const bw = dense ? 4.2 : 5.4
  const brush = [
    { d: roundRect(tip[0] + 14, tip[1] - bw / 2, len - 14, bw, bw / 2), fill: '#b91c1c' },
    { d: roundRect(tip[0] + 8, tip[1] - bw / 2 - 0.6, 7, bw + 1.2, 1), fill: '#d4d4d8' },
    {
      d: `M ${tip[0] + 8.5} ${f2(tip[1] - bw / 2 - 0.4)} Q ${tip[0] + 1} ${f2(tip[1] - bw / 2)} ${tip[0] - 1} ${tip[1]} ` +
        `Q ${tip[0] + 1} ${f2(tip[1] + bw / 2)} ${tip[0] + 8.5} ${f2(tip[1] + bw / 2 + 0.4)} Z`,
      fill: '#ff3d9a',
    },
  ]
  return (
    <>
      <Die dense={dense} parts={[{ d: board, fill: '#e9b872', fillRule: 'evenodd' }]} />
      {dense && (
        <path d={arc(250, 66, 40)} fill="none" stroke="#c08a45" strokeWidth={1.1} strokeLinecap="round" />
      )}
      {/* One loaded brush stroke across the wood. */}
      <path
        d={arc(262, 60.5, dense ? 34 : 40)}
        fill="none" stroke="#22c9e0" strokeWidth={dense ? 4.6 : 6} strokeLinecap="round"
        pathLength={100} className="gg-fx-write" style={{ strokeDasharray: 100, animationDuration: '3.8s' }}
      />
      {paints.map((p, i) => {
        const [x, y] = xy(p.deg, dense ? 63.5 : 63)
        return (
          <g key={i} className="gg-fx-dollop" style={{ ...SELF, animationDelay: `${(i * 0.5).toFixed(2)}s` }}>
            <path d={splat(x, y, ps, p.w)} fill={p.color} stroke={INK} strokeWidth={inkW(dense) * 0.75} />
            <ellipse cx={f2(x - ps * 0.3)} cy={f2(y - ps * 0.35)} rx={ps * 0.28} ry={ps * 0.18} fill="#ffffff" opacity={0.85} />
          </g>
        )
      })}
      <g transform={`rotate(${ang} ${tip[0]} ${tip[1]})`}>
        <g className="gg-fx-dab" style={pivot(tip[0] + len, tip[1])}>
          <Die dense={dense} parts={brush} />
        </g>
      </g>
    </>
  )
}
