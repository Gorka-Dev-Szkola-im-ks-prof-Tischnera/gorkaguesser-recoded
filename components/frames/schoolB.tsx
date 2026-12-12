import {
  C, R, ORIGIN, SELF, pivot, xy, at, arc, band, ring, roundRect, smooth, arcAt, HOLE,
} from './geometry'
import { Die, INK, HALO, inkW, type DecorProps } from './sticker'

/* ───────────────────────────────────────────────────────────────────────────
   School objects, part two: the bell, the paper plane, the pencil, physics,
   the chalkboard, the clock, the backpack and the end-of-year certificate.
   Same rules as part one (schoolA.tsx). Keyframes: frames.css.
   ─────────────────────────────────────────────────────────────────────────── */

const f2 = (n: number) => n.toFixed(2)
const disc = (x: number, y: number, r: number) =>
  `M ${f2(x - r)} ${f2(y)} A ${r} ${r} 0 1 0 ${f2(x + r)} ${f2(y)} A ${r} ${r} 0 1 0 ${f2(x - r)} ${f2(y)} Z`

/* ── Dzwonek ─────────────────────────────────────────────────────────────────
   The caretaker's hand bell on top of the avatar, swinging from its wooden
   handle with the clapper lagging behind, and the ring going out in waves on
   both sides. */
export function Bell({ dense }: DecorProps) {
  const k = dense ? 1 : 1.22
  const scale = dense ? undefined : `translate(${C} 0) scale(${k}) translate(${-C} 0)`
  const body =
    `M 66 12 Q 66 8.4 75 8.4 Q 84 8.4 84 12 L 85.6 20 Q 87.2 25 93.5 26.4 L 93.5 29.6 ` +
    `L 56.5 29.6 L 56.5 26.4 Q 62.8 25 64.4 20 Z`
  const waveC: [number, number] = [C, 18 * k]
  return (
    <>
      {[0, 1].map((i) =>
        ([-1, 1] as const).map((side) => (
          <g
            key={`${i}${side}`}
            className="gg-fx-ding"
            style={{ ...pivot(waveC[0], waveC[1]), animationDelay: `${(i * 0.25).toFixed(2)}s` }}
          >
            <Die
              dense={dense}
              parts={[{ d: arcAt(waveC[0], waveC[1], side > 0 ? 100 : 260, (dense ? 24 : 26) + i * (dense ? 6 : 8), 56), w: dense ? 1.8 : 2.6 }]}
            />
          </g>
        )),
      )}
      {dense &&
        [90, 270].map((deg) => (
          <g key={deg} className="gg-fx-ding" style={{ ...ORIGIN, animationDelay: '0.5s' }}>
            <Die dense={dense} parts={[{ d: arc(deg, 61, 26), w: 1.6 }, { d: arc(deg, 67, 18), w: 1.6 }]} />
          </g>
        ))}
      <g transform={scale}>
        <g className="gg-fx-ring" style={pivot(C, 1)}>
          <g className="gg-fx-clapper" style={pivot(C, 26)}>
            <Die dense={dense} parts={[{ d: `M ${C} 26 V 30.5`, w: dense ? 1.6 : 2 }, { d: disc(C, 31.5, 2.7), fill: '#78350f' }]} />
          </g>
          <Die
            dense={dense}
            parts={[
              { d: roundRect(C - 3.8, 0.5, 7.6, 10, 2.4), fill: '#a16207' },
              { d: body, fill: '#facc15' },
              { d: `M 57.5 26.4 H 92.5`, bare: true, w: dense ? 1.1 : 1.6 },
            ]}
          />
          <path d="M 69.2 12.5 L 67.6 23" stroke="#ffffff" strokeWidth={dense ? 1.8 : 2.2} strokeLinecap="round" />
        </g>
      </g>
    </>
  )
}

/* ── Samolocik ───────────────────────────────────────────────────────────────
   A paper plane folded out of a notebook page, flying laps round the avatar
   and leaving a dashed trail with one loop-the-loop in it. */
function planeTrail(dense: boolean) {
  const pts: [number, number][] = []
  const steps = dense ? 60 : 16
  const span = dense ? 170 : 105
  const [l0, l1] = [0.42, 0.6]
  for (let i = 0; i <= steps; i++) {
    const s = i / steps
    const deg = -12 - span * s
    let r = 64
    let along = 0
    if (dense && s > l0 && s < l1) {
      /* A circle laid over the lap, run fast enough to cross itself. */
      const u = (s - l0) / (l1 - l0)
      const rho = 8.5
      along = -rho * Math.sin(2 * Math.PI * u)
      r += rho * (1 - Math.cos(2 * Math.PI * u))
    }
    const [x, y] = xy(deg, r)
    /* Tangent at `deg`, pointing the way the plane flies (clockwise). */
    const a = (deg * Math.PI) / 180
    pts.push([x + Math.cos(a) * along, y + Math.sin(a) * along])
  }
  return smooth(pts, false)
}
export function Plane({ dense }: DecorProps) {
  const k = dense ? 1.25 : 1.75
  const nose: [number, number] = [91, 12]
  const wing = `M ${nose[0]} ${nose[1]} L 63 3.5 L 69.5 13 Z`
  const keel = `M ${nose[0]} ${nose[1]} L 69.5 13 L 66 20.5 Z`
  return (
    <g className="gg-fx-turn" style={{ ...ORIGIN, animationDuration: '9s' }}>
      <Die
        dense={dense}
        parts={[{
          d: planeTrail(dense), stroke: '#3b82f6', w: dense ? 1.7 : 2.8,
          className: dense ? 'gg-fx-march' : undefined,
          style: dense ? { strokeDasharray: '3.4 3.6' } : undefined,
        }]}
        halo={false}
      />
      <g transform={`translate(${C + 2} 12) scale(${k}) translate(${-C - 2} -12)`}>
        <g className="gg-fx-bob" style={SELF}>
          <Die
            dense={dense}
            parts={[
              { d: keel, fill: '#93c5fd' },
              { d: wing, fill: '#ffffff' },
              ...(dense ? [{ d: 'M 66.5 7.6 L 87 11.2', bare: true, w: 0.7, stroke: '#60a5fa' }] : []),
            ]}
          />
        </g>
      </g>
    </g>
  )
}

/* ── Ołówek ──────────────────────────────────────────────────────────────────
   A yellow pencil bent round the avatar, eraser and all, sweeping forward
   to close the circle with a graphite line. The line is drawn in step with
   the sweep, so the tip is always at its end. */
export function Pencil({ dense }: DecorProps) {
  const r1 = dense ? 53.5 : 53
  const r2 = dense ? 63.5 : 66
  const rm = (r1 + r2) / 2
  const hw = (r2 - r1) / 2
  const start = 40
  const end = 316
  const tipDeg = 20
  const line: [number, number][] = []
  for (let deg = 348; deg <= 360 + tipDeg; deg += 2) {
    line.push(xy(deg, rm + Math.sin(deg * 0.9) * 0.9))
  }
  const eraserEnd = end + 26
  const parts = [
    { d: band(start, end, r1, r2), fill: '#facc15' },
    { d: band(end, end + 12, r1 - 0.6, r2 + 0.6), fill: '#d4d4d8' },
    {
      d: `M ${at(end + 12, r2)} A ${r2} ${r2} 0 0 1 ${at(eraserEnd - 4, r2)} A ${hw} ${hw} 0 0 1 ${at(eraserEnd - 4, r1)} ` +
        `A ${r1} ${r1} 0 0 0 ${at(end + 12, r1)} Z`,
      fill: '#f9a8d4',
    },
    { d: `M ${at(start, r2)} L ${at(tipDeg, rm)} L ${at(start, r1)} Z`, fill: '#f5d0a9' },
    { d: `M ${at(tipDeg + 6.5, rm + hw * 0.36)} L ${at(tipDeg, rm)} L ${at(tipDeg + 6.5, rm - hw * 0.36)} Z`, fill: '#3f3f46', bare: true },
  ]
  return (
    <>
      {/* Graphite on a cream underlay, so the line survives a dark page. Both
          strokes run the same dash animation. */}
      {[[HALO, (dense ? 1.8 : 2.8) + 3.6], ['#3f3f46', dense ? 1.8 : 2.8]].map(([color, w]) => (
        <path
          key={color}
          d={smooth(line, false)} pathLength={100}
          fill="none" stroke={color as string} strokeWidth={w as number} strokeLinecap="round"
          className="gg-fx-pencil-line" style={{ strokeDasharray: 100 }}
        />
      ))}
      <g className="gg-fx-pencil" style={ORIGIN}>
        <Die dense={dense} parts={parts} />
        {dense && (
          <>
            <path d={arc((start + end) / 2, r1 + (r2 - r1) / 3, end - start)} fill="none" stroke="#ca8a04" strokeWidth={0.9} />
            <path d={arc((start + end) / 2, r1 + ((r2 - r1) * 2) / 3, end - start)} fill="none" stroke="#fde68a" strokeWidth={0.9} />
            {[end + 4, end + 8].map((deg) => (
              <path key={deg} d={`M ${at(deg, r1 - 0.6)} L ${at(deg, r2 + 0.6)}`} stroke={INK} strokeWidth={0.8} />
            ))}
          </>
        )}
      </g>
    </>
  )
}

/* ── Magnes ──────────────────────────────────────────────────────────────────
   A horseshoe magnet with the avatar sitting in the bend: straight arms up
   both sides, steel pole pieces marked N and S, field lines running pole to
   pole over the top, and paper clips stuck to the iron. */
function paperclip(x: number, y: number, rot: number, delay: string) {
  const d = `M ${x - 2} ${y + 6} V ${y - 4} a 2 2 0 0 1 4 0 V ${y + 7} a 3 3 0 0 1 -6 0 V ${y - 6} a 4 4 0 0 1 8 0 V ${y + 4}`
  return (
    <g transform={`rotate(${rot} ${x} ${y})`}>
      <g className="gg-fx-tug" style={{ animationDelay: delay }}>
        <path d={d} fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
        <path d={d} fill="none" stroke="#e2e8f0" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </g>
  )
}
export function Magnet({ dense }: DecorProps) {
  const r1 = dense ? 55 : 54
  const r2 = dense ? 69 : 71
  const top = dense ? 12 : 11
  const capH = dense ? 14 : 16
  const body =
    `M ${C + r2} ${C} V ${top + capH} H ${C + r1} V ${C} A ${r1} ${r1} 0 0 1 ${C - r1} ${C} ` +
    `V ${top + capH} H ${C - r2} V ${C} A ${r2} ${r2} 0 0 0 ${C + r2} ${C} Z`
  const capR = `M ${C + r1} ${top} H ${C + r2} V ${top + capH} H ${C + r1} Z`
  const capL = `M ${C - r2} ${top} H ${C - r1} V ${top + capH} H ${C - r2} Z`
  const fieldW = dense ? 1.8 : 2.6
  const lines: [number, number][] = dense ? [[top + 4, -7], [top + 10, 5]] : [[top + 5, -6], [top + 12, 6]]
  const mid = (r1 + r2) / 2
  return (
    <>
      {lines.map(([y, peak], i) => (
        <path
          key={i}
          d={`M ${C + r1 - 1} ${y} Q ${C} ${peak} ${C - r1 + 1} ${y}`}
          fill="none" stroke="#22c9e0" strokeWidth={fieldW}
          strokeDasharray={dense ? '4 3' : '4.5 2.5'} strokeLinecap="round"
          className="gg-fx-march" style={{ animationDuration: `${1.1 + i * 0.5}s` }}
        />
      ))}
      <Die dense={dense} parts={[{ d: body, fill: '#ef4444' }, { d: capR, fill: '#e5e7eb' }, { d: capL, fill: '#e5e7eb' }]} />
      {/* Highlight down the outside of the iron. */}
      <path
        d={`M ${C + r2 - 3.2} ${top + capH + 3} V ${C} A ${r2 - 3.2} ${r2 - 3.2} 0 0 1 ${C - r2 + 3.2} ${C} V ${top + capH + 3}`}
        fill="none" stroke="#fca5a5" strokeWidth={dense ? 1.6 : 2.2} strokeLinecap="round"
      />
      {dense && (
        <>
          {([['N', C + mid], ['S', C - mid]] as const).map(([t, x]) => (
            <text key={t} x={x} y={top + capH / 2 + 0.4} textAnchor="middle" dominantBaseline="central"
              fontFamily="ui-sans-serif, system-ui, sans-serif" fontWeight={900} fontSize={8.5} fill={INK}>{t}</text>
          ))}
          {paperclip(...xy(148, r2 + 4), -30, '0s')}
          {paperclip(...xy(206, r2 + 4), 25, '0.5s')}
        </>
      )}
    </>
  )
}

/* ── Tablica ─────────────────────────────────────────────────────────────────
   The one frame that is not round: a green chalkboard in a wooden frame with
   the avatar set into it, sums and doodles in the corners (one of them being
   written as you watch), and the chalk tray underneath. */
export function Chalkboard({ dense }: DecorProps) {
  const frame = `${roundRect(3, 9, 144, 132, 3.5)} ${roundRect(9, 15, 132, 120, 1.5)}`
  const surface = `${roundRect(9, 15, 132, 120, 1.5)} ${HOLE(R + 2)}`
  const cw = dense ? 1.5 : 2.6
  const sums = dense
    ? 'M 14 21.5 q 3.5 -3 6.5 0 q 1 2.6 -6.5 8 h 7.5 M 25.5 25.5 h 6 M 28.5 22.5 v 6 M 35 21.5 q 3.5 -3 6.5 0 q 1 2.6 -6.5 8 h 7.5'
    : 'M 15 21 q 5 -4 9 0 q 1.5 3.5 -9 11 h 10.5 M 29 26 h 8 M 33 22 v 8'
  const star = (cx: number, cy: number, r: number) => {
    const pts = Array.from({ length: 5 }, (_, i) => {
      const a = ((i * 144 - 90) * Math.PI) / 180
      return `${f2(cx + r * Math.cos(a))} ${f2(cy + r * Math.sin(a))}`
    })
    return `M ${pts.join(' L ')} Z`
  }
  return (
    <>
      <Die
        dense={dense}
        parts={[
          { d: surface, fill: '#1e5b44', fillRule: 'evenodd' },
          { d: frame, fill: '#b45309', fillRule: 'evenodd' },
          { d: roundRect(14, 139, 122, 5.5, 2), fill: '#7c2d12' },
        ]}
      />
      {/* A chalk wipe, the ghost of the last lesson. */}
      <path d={arc(225, 62, 30)} fill="none" stroke="#ffffff" strokeOpacity={0.12} strokeWidth={dense ? 7 : 9} strokeLinecap="round" />
      <g fill="none" stroke="#f5f5f4" strokeWidth={cw} strokeLinecap="round" strokeLinejoin="round" opacity={0.92}>
        <path d={sums} />
        <path d={star(dense ? 127 : 125, dense ? 29 : 30, dense ? 7.5 : 9.5)} pathLength={100}
          className="gg-fx-write" style={{ strokeDasharray: 100, animationDuration: '5.2s' }} />
        {dense && <path d="M 17 124 q 3 -5 6 -1 q 3 -4 6 1 q -2 4 -6 7 q -4 -3 -6 -7 Z" />}
        <path d={dense ? 'M 121 123 l 4 4 l 9 -10' : 'M 117 121 l 6 6 l 13 -14'} />
      </g>
      <Die
        dense={dense}
        parts={[
          { d: roundRect(dense ? 99 : 96, 135, dense ? 14 : 18, 4.5, 2), fill: '#ffffff' },
          { d: roundRect(dense ? 34 : 30, 132.5, dense ? 17 : 21, 7, 1.5), fill: '#475569' },
          { d: roundRect(dense ? 34 : 30, 132.5, dense ? 17 : 21, 2.8, 1.2), fill: '#fde68a', bare: true },
        ]}
      />
    </>
  )
}

/* ── Zegar ───────────────────────────────────────────────────────────────────
   The classroom wall clock: a cream dial round the avatar with hour marks and
   numerals, a black rim, and hands that live on the dial ring so they never
   cross the face. The second hand ticks; the lesson flies. */
export function Clock({ dense }: DecorProps) {
  const dial = dense ? 67 : 68
  const rim = dense ? 73 : 74.5
  const ticks = Array.from({ length: 12 }, (_, i) => i * 30)
  /* A hand pointing at twelve, rooted just inside the avatar's edge. */
  const hand = (len: number, w: number) => {
    const y0 = C - (R - 3)
    return `M ${f2(C - w / 2)} ${f2(y0)} L ${C} ${f2(C - len)} L ${f2(C + w / 2)} ${f2(y0)} Z`
  }
  return (
    <>
      <Die
        dense={dense}
        parts={[
          { d: ring(dial, rim), fill: '#141118', fillRule: 'evenodd' },
          { d: ring(R, dial), fill: '#fdfbf6', fillRule: 'evenodd', bare: true },
        ]}
      />
      <path d={arc(315, rim - 2.2, 50)} fill="none" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={dense ? 1.4 : 2} strokeLinecap="round" />
      {dense &&
        Array.from({ length: 60 }, (_, i) =>
          i % 5 ? (
            <path key={i} d={`M ${at(i * 6, dial - 2.6)} L ${at(i * 6, dial - 0.6)}`} stroke={INK} strokeWidth={0.7} />
          ) : null,
        )}
      {ticks.map((deg) => {
        const major = deg % 90 === 0
        if (dense && major) return null
        return (
          <path
            key={deg}
            d={`M ${at(deg, dial - (major ? 9 : dense ? 6 : 7))} L ${at(deg, dial - 0.6)}`}
            stroke={INK} strokeWidth={dense ? (major ? 2.8 : 2) : major ? 4 : 2.8} strokeLinecap="butt"
          />
        )
      })}
      {dense &&
        ([['12', 0], ['3', 90], ['6', 180], ['9', 270]] as const).map(([n, deg]) => {
          const [x, y] = xy(deg, dial - 7.4)
          return (
            <text key={n} x={f2(x)} y={f2(y)} textAnchor="middle" dominantBaseline="central"
              fontFamily="ui-sans-serif, system-ui, sans-serif" fontWeight={800} fontSize={8.6} fill={INK}>
              {n}
            </text>
          )
        })}
      {/* Hands. Each is drawn pointing at twelve and set to 10:10 by its
          wrapper, so a reduced-motion still shows the classic clock-face pose. */}
      <g transform={`rotate(300 ${C} ${C})`}>
        <path d={hand(R + 9, dense ? 5 : 7)} fill={INK} className="gg-fx-turn" style={{ ...ORIGIN, animationDuration: '600s' }} />
      </g>
      <g transform={`rotate(60 ${C} ${C})`}>
        <path d={hand(dial - 2, dense ? 4 : 6)} fill={INK} className="gg-fx-turn" style={{ ...ORIGIN, animationDuration: '50s' }} />
      </g>
      <g transform={`rotate(200 ${C} ${C})`}>
        <g className="gg-fx-tick" style={ORIGIN}>
          <path d={`M ${C} ${C - R + 4} L ${C} ${C - dial + 1.5}`} stroke="#e11d48" strokeWidth={dense ? 1.3 : 2.2} strokeLinecap="round" />
          {dense && <path d={disc(C, C - dial + 8, 1.9)} fill="#e11d48" />}
        </g>
      </g>
    </>
  )
}

/* ── Plecak ──────────────────────────────────────────────────────────────────
   The avatar as the front of a school backpack: a domed bag with a grab
   handle, a zip over the top with its pull swinging, a front pocket under
   the chin, side buckles, and the patches every backpack collects. */
function patchStar(cx: number, cy: number, r: number) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const rr = i % 2 ? r * 0.45 : r
    const a = ((i * 36 - 90) * Math.PI) / 180
    return `${f2(cx + rr * Math.cos(a))} ${f2(cy + rr * Math.sin(a))}`
  })
  return `M ${pts.join(' L ')} Z`
}
export function Backpack({ dense }: DecorProps) {
  const [L, Rt, T, B] = dense ? [11, 139, 11, 145] : [9, 141, 10, 146]
  const bag =
    `M ${L} 62 C ${L} 26 ${C - 38} ${T} ${C} ${T} C ${C + 38} ${T} ${Rt} 26 ${Rt} 62 ` +
    `V ${B - 14} Q ${Rt} ${B} ${Rt - 14} ${B} H ${L + 14} Q ${L} ${B} ${L} ${B - 14} Z ${HOLE(R + 1)}`
  const zip = `M ${L + 6} 66 C ${L + 6} 32 ${C - 34} ${T + 6} ${C} ${T + 6} C ${C + 34} ${T + 6} ${Rt - 6} 32 ${Rt - 6} 66`
  const pocket = band(116, 244, R + 1, dense ? 66 : 68)
  const pull: [number, number] = [Rt - 6, 66]
  const handle = `M ${C - 13} ${T + 1} C ${C - 13} ${dense ? -2 : -3} ${C + 13} ${dense ? -2 : -3} ${C + 13} ${T + 1}`
  const buckle = (side: 1 | -1) => {
    const x = side > 0 ? Rt : L
    return [
      { d: roundRect(x - 3.5, 80, 7, 26, 2), fill: '#27272a' },
      { d: roundRect(x - 5, 86, 10, 9, 2), fill: '#ffd02e' },
    ]
  }
  return (
    <>
      <Die
        dense={dense}
        parts={[
          { d: handle, stroke: INK, w: dense ? 6.5 : 8.5 },
          { d: bag, fill: '#7b2ff2', fillRule: 'evenodd' },
          { d: pocket, fill: '#22c9e0' },
        ]}
      />
      <path d={handle} fill="none" stroke="#22c9e0" strokeWidth={dense ? 3.4 : 4.6} strokeLinecap="round" />
      {dense && (
        <path d={arc(180, 63.5, 116)} fill="none" stroke="#0e7490" strokeWidth={0.9} strokeDasharray="2.4 2.2" />
      )}
      {/* The zip: tape, then teeth. */}
      <path d={zip} fill="none" stroke="#27272a" strokeWidth={dense ? 3.6 : 4.6} strokeLinecap="round" />
      {dense && <path d={zip} fill="none" stroke="#e5e7eb" strokeWidth={2.2} strokeDasharray="1 1.3" />}
      <Die dense={dense} parts={[...buckle(1), ...buckle(-1)]} />
      <g className="gg-fx-swing" style={pivot(pull[0], pull[1])}>
        <Die
          dense={dense}
          parts={[
            { d: roundRect(pull[0] - 2.8, pull[1] - 2.8, 5.6, 5.6, 1.2), fill: '#d4d4d8' },
            { d: roundRect(pull[0] - (dense ? 2.6 : 3.4), pull[1] + 2, dense ? 5.2 : 6.8, dense ? 12 : 14, 2.4), fill: '#ff3d9a' },
          ]}
        />
      </g>
      <g className="gg-fx-sway" style={pivot(C, 136)}>
        <Die dense={dense} parts={[{ d: roundRect(C - 10, 130, 20, 12.5, 3), fill: '#ff3d9a' }]} />
        <text x={C} y={136.6} textAnchor="middle" dominantBaseline="central"
          fontFamily="ui-sans-serif, system-ui, sans-serif" fontWeight={900} fontSize={dense ? 8 : 9.5} fill={INK}>GG</text>
      </g>
      <g className="gg-fx-sway" style={{ ...pivot(24, 30), animationDelay: '-1.2s' }}>
        <Die dense={dense} parts={[{ d: patchStar(dense ? 25 : 24, dense ? 31 : 30, dense ? 9 : 11), fill: '#ffd02e' }]} />
      </g>
      {dense && (
        <g className="gg-fx-sway" style={{ ...pivot(126, 126), animationDelay: '-2.1s' }}>
          <Die dense={dense} parts={[{ d: 'M 128 115 L 121 126 H 126 L 123 136 L 131 123 H 126.5 Z', fill: '#8fd41f' }]} />
        </g>
      )}
    </>
  )
}

/* ── Świadectwo ──────────────────────────────────────────────────────────────
   The end-of-year certificate with the red-and-white stripe (the one you get
   for straight A's), the avatar set into the page, a signature, and the
   school's round stamp coming down on it. */
export function Certificate({ id, dense }: DecorProps) {
  const sheet = `${roundRect(9, 2, 132, 146, 2)} ${HOLE(R + 2)}`
  const [sx, sy] = dense ? [120, 124] : [118, 120]
  const sr = dense ? 13 : 16
  return (
    <>
      <defs>
        <clipPath id={`${id}p`}>
          <path d={sheet} clipRule="evenodd" />
        </clipPath>
      </defs>
      <g transform={`rotate(-4 ${C} ${C})`}>
        <Die dense={dense} parts={[{ d: sheet, fill: '#fdfbf6', fillRule: 'evenodd' }]} />
        <g clipPath={`url(#${id}p)`}>
          {/* The stripe runs corner to corner; the avatar hides its middle. */}
          <path d="M -20 150 L 150 -20" stroke="#dc2626" strokeWidth={dense ? 15 : 19} />
          <path d={dense ? 'M -14.5 155.5 L 155.5 -14.5' : 'M -13 157 L 157 -13'} stroke="#ffffff" strokeWidth={dense ? 4 : 5} />
          {dense && (
            <g stroke="#a8a29e" strokeWidth={1.3} strokeLinecap="round">
              <path d="M 16 10 H 46 M 16 15 H 38 M 104 133 H 134 M 108 140 H 134" />
            </g>
          )}
        </g>
        <path d={sheet} fill="none" fillRule="evenodd" stroke={INK} strokeWidth={inkW(dense)} />
        {dense && (
          <path
            d="M 15 136 q 4 -9 7 -2 q 2 5 5 -3 q 2 -5 4 1 q 2 4 6 0 l 6 -2"
            pathLength={100} fill="none" stroke="#1d4ed8" strokeWidth={1.3} strokeLinecap="round"
            className="gg-fx-write" style={{ strokeDasharray: 100, animationDelay: '0.6s' }}
          />
        )}
      </g>
      <g className="gg-fx-stamp" style={pivot(sx, sy)}>
        <g transform={`rotate(-14 ${sx} ${sy})`} opacity={0.9}>
          <circle cx={sx} cy={sy} r={sr} fill="#fdfbf6" fillOpacity={0.6} stroke="#dc2626" strokeWidth={dense ? 1.8 : 2.6} />
          <circle cx={sx} cy={sy} r={sr - (dense ? 3.6 : 4.6)} fill="none" stroke="#dc2626" strokeWidth={dense ? 1 : 1.6} />
          {dense && (
            <circle cx={sx} cy={sy} r={sr - 1.8} fill="none" stroke="#dc2626" strokeWidth={1.8} strokeDasharray="1.4 1.6" />
          )}
          {/* An eagle reduced to a crowned chevron: the read is "official", not heraldry. */}
          <path
            d={`M ${sx - 4.5} ${sy - 1} L ${sx} ${sy + 4} L ${sx + 4.5} ${sy - 1} M ${sx - 2.5} ${sy - 4} L ${sx - 1.2} ${sy - 2.2} L ${sx} ${sy - 4.2} L ${sx + 1.2} ${sy - 2.2} L ${sx + 2.5} ${sy - 4}`}
            fill="none" stroke="#dc2626" strokeWidth={dense ? 1.5 : 2} strokeLinecap="round" strokeLinejoin="round"
          />
        </g>
      </g>
    </>
  )
}
