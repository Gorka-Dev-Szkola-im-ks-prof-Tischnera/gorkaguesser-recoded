import { C, R, ORIGIN, SELF, pivot, xy, smooth, sparkle } from './geometry'
import type { DecorProps } from './sticker'

/* ───────────────────────────────────────────────────────────────────────────
   Four frames that used to share a renderer with an older shop frame, and now
   have their own subject. The shop frame of each pair kept the original:

     ice   (crystals)  vs  frost    -> icicles: snow on top, icicles hanging off
                                       the bottom, a drop forming and falling
     gold  (glints)    vs  gold_lux -> chain: a heavy gold chain with a cut gem
                                       pendant swinging under the chin
     energy (bolts)    vs  storm    -> raincloud: a storm front over the top,
                                       rain down both sides, a flash inside
     rainbow (beams)   vs  prism    -> prism: a glass prism splitting one white
                                       beam into a spectrum fanned over the top

   These stay in the elemental style of the frames they sit next to (light and
   gradients, no ink line); only the school objects are stickers.
   ─────────────────────────────────────────────────────────────────────────── */

const f2 = (n: number) => n.toFixed(2)

/* ── Frost: icicles ──────────────────────────────────────────────────────────
   Gravity is the whole difference from `crystals`: the ice frame grows shards
   outward all round, this one hangs everything straight down. */
export function Icicles({ id, dense, a, b }: DecorProps) {
  const cap: [number, number][] = []
  const span = dense ? [-78, 78] : [-74, 74]
  const step = dense ? 13 : 18.5
  for (let deg = span[0], i = 0; deg <= span[1] + 0.01; deg += step, i++) {
    cap.push(xy(deg, R + (i % 2 ? (dense ? 9.5 : 11) : (dense ? 6.5 : 7.5))))
  }
  const inner: [number, number][] = []
  for (let deg = span[1]; deg >= span[0] - 0.01; deg -= step / 2) inner.push(xy(deg, R - 0.5))
  const snow = smooth([...cap, ...inner])
  const drops = dense
    ? [[112, 9, 4.6], [124, 13, 5.6], [138, 18, 6.4], [152, 22, 6.6], [166, 26, 7], [180, 28, 7.4], [194, 24, 7], [208, 21, 6.6], [222, 17, 6.2], [236, 12, 5.4], [248, 8, 4.6]]
    : [[124, 14, 8.5], [152, 22, 10], [180, 28, 11], [208, 22, 10], [236, 14, 8.5]]
  return (
    <>
      <defs>
        <linearGradient id={`${id}i`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity={0.95} />
          <stop offset="0.55" stopColor={a} stopOpacity={0.85} />
          <stop offset="1" stopColor={b} stopOpacity={0.7} />
        </linearGradient>
      </defs>
      {drops.map(([deg, len, w], i) => {
        const [x, y] = xy(deg, R + 1.5)
        const tipX = x + (i % 2 ? 0.6 : -0.6)
        const d =
          `M ${f2(x - w / 2)} ${f2(y - 1)} Q ${f2(x - w * 0.3)} ${f2(y + len * 0.5)} ${f2(tipX)} ${f2(y + len)} ` +
          `Q ${f2(x + w * 0.3)} ${f2(y + len * 0.5)} ${f2(x + w / 2)} ${f2(y - 1)} Z`
        return (
          <g key={i}>
            <path d={d} fill={`url(#${id}i)`} stroke={b} strokeOpacity={0.75} strokeWidth={dense ? 0.8 : 1.3} strokeLinejoin="round" />
            <path d={`M ${f2(x - w * 0.18)} ${f2(y + 1)} L ${f2(x - w * 0.1)} ${f2(y + len * 0.55)}`} stroke="#ffffff" strokeOpacity={0.8} strokeWidth={dense ? 0.8 : 1.1} strokeLinecap="round" />
            {(dense ? len >= 24 : len >= 20) && (
              <path
                d={`M ${f2(tipX)} ${f2(y + len + 0.5)} q 1.9 2.6 0 4.2 q -1.9 -1.6 0 -4.2 Z`}
                fill="#e0f2fe" stroke={b} strokeWidth={0.5}
                className="gg-fx-drop"
                style={{ animationDelay: `${(i * 0.7).toFixed(2)}s` }}
              />
            )}
          </g>
        )
      })}
      {/* Blue-grey edge: white snow on a cream page needs a line to exist. */}
      <path d={snow} fill="#f8fafc" stroke={b} strokeOpacity={0.6} strokeWidth={dense ? 1.1 : 1.6} strokeLinejoin="round" />
      {dense &&
        [-40, 8, 52].map((deg, i) => {
          const [x, y] = xy(deg, R + 5.5)
          return <path key={i} d={sparkle(x, y, 2.6)} fill="#ffffff" className="gg-fx-twinkle" style={{ ...SELF, animationDelay: `${i * 0.6}s` }} />
        })}
    </>
  )
}

/* ── Gold lux: chain ─────────────────────────────────────────────────────────
   Interlocking links, flat and edge-on in turn so they read as a chain and
   not a dashed ring, creeping round slowly, and a cut gem on a bail at the
   bottom that swings on its own. */
export function Chain({ id, dense, a, b }: DecorProps) {
  const n = dense ? 22 : 14
  const r = dense ? 57.5 : 58
  const len = ((2 * Math.PI * r) / n) * 0.72
  const hang = 180
  const [bx, by] = xy(hang, r + 2)
  const gem = dense ? 1 : 1.35
  return (
    <>
      <defs>
        <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1={C - R} y1={C - R} x2={C + R} y2={C + R}>
          <stop offset="0" stopColor="#fffbeb" />
          <stop offset="0.35" stopColor={a} />
          <stop offset="0.5" stopColor="#fde68a" />
          <stop offset="0.75" stopColor={b} />
          <stop offset="1" stopColor="#78350f" />
        </linearGradient>
      </defs>
      <g className="gg-fx-turn-vslow" style={ORIGIN}>
        {Array.from({ length: n }, (_, i) => {
          const deg = (i / n) * 360
          const [x, y] = xy(deg, r)
          const flat = i % 2 === 0
          return (
            <ellipse
              key={i}
              cx={f2(x)} cy={f2(y)} rx={f2(len)} ry={flat ? (dense ? 3.6 : 4.4) : (dense ? 1.4 : 1.9)}
              transform={`rotate(${f2(deg)} ${f2(x)} ${f2(y)})`}
              fill={flat ? 'none' : `url(#${id}g)`}
              stroke={flat ? `url(#${id}g)` : '#78350f'}
              strokeWidth={flat ? (dense ? 2.2 : 2.8) : 0.6}
            />
          )
        })}
      </g>
      <g className="gg-fx-swing" style={pivot(bx, by - 2)}>
        <g transform={`translate(${f2(bx)} ${f2(by)}) scale(${gem})`}>
          <circle cx={0} cy={1.6} r={2.4} fill="none" stroke={`url(#${id}g)`} strokeWidth={1.6} />
          <path d="M 0 16 L -7 8 L -4.5 4.2 L 4.5 4.2 L 7 8 Z" fill="#fffbeb" stroke="#b45309" strokeWidth={1} strokeLinejoin="round" />
          <path d="M -7 8 H 7 M -4.5 4.2 L -2 8 L 0 16 L 2 8 L 4.5 4.2 M -2 8 L 0 4.2 L 2 8" fill="none" stroke="#f59e0b" strokeWidth={0.6} strokeLinejoin="round" />
          <path d={sparkle(-2.6, 6.4, 3.4, 0.16)} fill="#ffffff" className="gg-fx-twinkle" style={SELF} />
        </g>
      </g>
    </>
  )
}

/* ── Storm: raincloud ────────────────────────────────────────────────────────
   A storm front parked on the avatar's head: two banks of cloud with a flash
   lighting them from inside now and then, and rain slanting down both sides.
   The `bolts` frame is lightning itself; this one is the weather. */
function cloud(cx: number, cy: number, s: number, flip = false) {
  const k = flip ? -1 : 1
  const pts: [number, number][] = [
    [-20, 6], [-21, -1], [-15, -6], [-9, -6], [-5, -12], [4, -13], [9, -8], [15, -9], [21, -3], [20, 5], [10, 8], [-8, 8],
  ]
  return smooth(pts.map(([x, y]) => [cx + k * x * s, cy + y * s]))
}
export function Raincloud({ id, dense, a }: DecorProps) {
  const s = dense ? 1 : 1.18
  const left = cloud(dense ? 42 : 40, dense ? 22 : 22, s)
  const right = cloud(dense ? 106 : 110, dense ? 18 : 18, s * (dense ? 1.05 : 1), true)
  const drops = dense
    ? [64, 76, 88, 100, 112, 124, 236, 248, 260, 272, 284, 296]
    : [70, 92, 114, 246, 268, 290]
  return (
    <>
      <defs>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#94a3b8" />
          <stop offset="0.6" stopColor="#475569" />
          <stop offset="1" stopColor="#1e293b" />
        </linearGradient>
      </defs>
      {drops.map((deg, i) => {
        const [x, y] = xy(deg, R + 6 + (i % 3) * 4)
        return (
          <path
            key={i}
            d={`M ${f2(x)} ${f2(y)} l -2.4 ${dense ? 7 : 9}`}
            stroke={i % 2 ? '#7dd3fc' : '#bae6fd'} strokeWidth={dense ? 1.6 : 2.4} strokeLinecap="round"
            className="gg-fx-rain"
            style={{ animationDelay: `${((i * 0.37) % 1.1).toFixed(2)}s` }}
          />
        )
      })}
      {dense && (
        <g className="gg-fx-strike" style={{ opacity: 0, animationDelay: '0.2s' }}>
          <path d="M 33 31 L 27.5 40 L 32 40 L 26 51" fill="none" stroke="#a16207" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 33 31 L 27.5 40 L 32 40 L 26 51" fill="none" stroke={a} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {[right, left].map((d, i) => (
        <g key={i}>
          <path d={d} fill={`url(#${id}c)`} stroke="#0f172a" strokeOpacity={0.7} strokeWidth={dense ? 1 : 1.4} />
          {/* The flash inside the cloud. Invisible at rest (a still frame is a
              cloud, not a cloud mid-flash); the strike keyframes bring it up. */}
          <g opacity={0.6}>
            <path d={d} fill={a} className="gg-fx-strike" style={{ opacity: 0, animationDelay: `${(0.2 + i * 1.7).toFixed(2)}s` }} />
          </g>
        </g>
      ))}
      {/* Rim light on the cloud tops, so they still read on a dark profile. */}
      <path d={`M 24 ${dense ? 17 : 16} q 4 -6 10 -6 q 3 -6 10 -6`} fill="none" stroke="#e2e8f0" strokeWidth={dense ? 1.3 : 1.8} strokeLinecap="round" />
    </>
  )
}

/* ── Prism ───────────────────────────────────────────────────────────────────
   One white beam goes into a glass prism above the avatar's shoulder and a
   spectrum fans out of it over the top. `beams` (the rainbow frame) is light
   radiating from the ring; this is light being split, with the prism in it. */
const SPECTRUM = ['#f43f5e', '#f59e0b', '#facc15', '#22c55e', '#06b6d4', '#6366f1', '#a855f7']
export function Prism({ id, dense }: DecorProps) {
  const hues = dense ? SPECTRUM : SPECTRUM.filter((_, i) => i % 2 === 0)
  const top: [number, number] = [25, 4]
  const bl: [number, number] = [7, 35]
  const br: [number, number] = [43, 35]
  /* Exit point on the right face, and the fan's spread where it leaves the box. */
  const ex = [34.5, 19.5]
  const y0 = dense ? -2 : -4
  const y1 = dense ? 33 : 35
  const step = (y1 - y0) / hues.length
  return (
    <>
      <defs>
        {hues.map((h, i) => (
          <linearGradient key={i} id={`${id}s${i}`} gradientUnits="userSpaceOnUse" x1={ex[0]} y1={0} x2={150} y2={0}>
            <stop offset="0" stopColor={h} stopOpacity={1} />
            <stop offset="0.7" stopColor={h} stopOpacity={0.85} />
            <stop offset="1" stopColor={h} stopOpacity={0} />
          </linearGradient>
        ))}
      </defs>
      {hues.map((_, i) => {
        const s0 = ex[1] - 1.6 + (i / hues.length) * 3.2
        const s1 = s0 + 3.2 / hues.length
        return (
          <path
            key={i}
            d={`M ${ex[0]} ${f2(s0)} L 152 ${f2(y0 + i * step)} L 152 ${f2(y0 + (i + 1) * step)} L ${ex[0]} ${f2(s1)} Z`}
            fill={`url(#${id}s${i})`}
            className="gg-fx-breathe"
            style={{ animationDelay: `${(i * 0.22).toFixed(2)}s`, animationDuration: '3.4s' }}
          />
        )
      })}
      <g className="gg-fx-beam">
        <path d={`M -2 ${dense ? 27 : 28} L 16.5 ${dense ? 20.5 : 21}`} stroke="#94a3b8" strokeOpacity={0.6} strokeWidth={dense ? 4.6 : 6.4} strokeLinecap="round" />
        <path d={`M -2 ${dense ? 27 : 28} L 16.5 ${dense ? 20.5 : 21}`} stroke="#ffffff" strokeWidth={dense ? 2.6 : 3.8} strokeLinecap="round" />
      </g>
      <path
        d={`M ${top[0]} ${top[1]} L ${br[0]} ${br[1]} L ${bl[0]} ${bl[1]} Z`}
        fill="#e0f2fe" fillOpacity={0.55} stroke="#ffffff" strokeWidth={dense ? 1.6 : 2.4} strokeLinejoin="round"
      />
      <path d={`M ${top[0]} ${top[1]} L ${br[0]} ${br[1]} L ${bl[0]} ${bl[1]} Z`} fill="none" stroke="#0284c7" strokeOpacity={0.85} strokeWidth={dense ? 0.9 : 1.3} strokeLinejoin="round" />
      <path d={`M ${top[0] - 1.6} ${top[1] + 6} L ${bl[0] + 5} ${bl[1] - 3.5}`} stroke="#ffffff" strokeWidth={dense ? 1.6 : 2.2} strokeLinecap="round" />
      {dense && <path d={sparkle(top[0], top[1] + 1, 3.6, 0.16)} fill="#ffffff" className="gg-fx-twinkle" style={SELF} />}
    </>
  )
}
