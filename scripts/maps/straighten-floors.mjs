#!/usr/bin/env node
/**
 * Straightens the traced floor plans and writes them in the sticker style.
 *
 *   node scripts/maps/straighten-floors.mjs                     all floors, repo paths
 *   node scripts/maps/straighten-floors.mjs <inDir> <outDir>    other folders
 *   ... --no-labels    leave the labels layer empty (for places that draw their own)
 *   ... --flat         no die-cut halo and shadow under the building
 *
 * Input:  public/maps/svg/gg_floor_N.svg, the layered trace written by
 *         trace-floors.mjs (rooms, fixtures, stairs, doors, walls, labels).
 * Output: the same layers, ids, classes and data-* attributes in the same
 *         2000 x 2000 space, so build-floor-data.mjs reads the result as it
 *         reads the trace and a guess at (x, y) stays at (x, y).
 *
 * The trace follows a hand drawing, so every wall wobbles and whole wings lean
 * by a few pixels. This pass redraws it with a ruler:
 *
 *   1. Every outline is simplified, and each edge is read as horizontal,
 *      vertical or neither (within 15 degrees).
 *   2. Edges that continue each other become one run. A step smaller than
 *      JOG between two runs is hand shake, so the runs join; a short cut
 *      across a corner is removed, so the corner is square.
 *   3. Runs from every layer of the floor are clustered: walls that were meant
 *      to line up share one coordinate. Nothing moves more than a few pixels
 *      (25 px is a metre).
 *   4. Outlines are rebuilt from the runs. A chain of slanted edges that fits
 *      a circle (the apse, the tower corner) is redrawn as a true arc.
 *   5. Windows, lockers and stair flights that are boxes are snapped to the
 *      same lines; stair treads are redrawn evenly.
 *
 * Then it is drawn like the rest of the game: ink walls, flat paper floors,
 * one colour per kind of room, on a die-cut cream halo with a hard shadow.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const flags = new Set(args.filter((a) => a.startsWith('--')))
const dirs = args.filter((a) => !a.startsWith('--'))
const ROOT = join(HERE, '..', '..')
const IN_DIR = dirs[0] ?? join(ROOT, 'public/maps/svg')
const OUT_DIR = dirs[1] ?? join(ROOT, 'public/maps/clean')
const FLOORS = [1, 2, 3, 4, 5]
const WITH_LABELS = !flags.has('--no-labels')
const FLAT = flags.has('--flat')

/* ── Tunables (plan pixels; 25 px = 1 m) ───────────────────────────────── */

/** Outline simplification before anything is measured. */
const SIMPLIFY = 3.2
/** An edge within this slope of an axis is meant to be on it (tan 15 deg). */
const AXIS_SLOPE = 0.268
/** A step smaller than this between two parallel runs is hand shake. */
const JOG = 9
/** A nick or bump shallower and shorter than this is dropped. */
const DENT_DEPTH = 15
const DENT_LENGTH = 56
/** A cut across a corner shorter than this is a rounded pen corner. */
const CHAMFER = 12
/** Runs closer than this share one line. */
const LINE_GAP = 4.5
/** ... but one line never swallows runs further apart than this. */
const LINE_SPAN = 9
/** A slanted chain must fit a circle this well to become an arc. */
const ARC_FIT = 6
/** Strips that chain further than this are a partition, not a window. */
const WINDOW_MAX = 170
/** Thickness of a window slit. */
const WINDOW = 12
/** Stair treads, centre to centre. */
const TREAD = 13

/* ── The look ───────────────────────────────────────────────────────────── */

const INK = '#141118'
const CREAM = '#fff8ec'
const LOOK = {
  korytarz: { fill: '#fff8ec' },
  klatka: { fill: '#f3e6cf' },
  pomieszczenie: { fill: '#e7dcf7' },
  klasa: { fill: '#c9a6ff' },
  niedostepne: { fill: 'url(#fp-hatch-niedostepne)', bg: '#ffe3cf', ink: '#ff6b1a' },
  nieistniejace: { fill: 'url(#fp-hatch-nieistniejace)', bg: '#dcd5e6', ink: '#8d83a0' },
  wc: { fill: 'url(#fp-hatch-wc)', bg: '#ffd3e8', ink: '#ff3d9a' },
  wyjscie: { fill: 'url(#fp-hatch-wyjscie)', bg: '#e3f7b8', ink: '#6fae12' },
}
const OPEN_KINDS = new Set(['korytarz', 'klatka'])

/* ── Reading the trace ──────────────────────────────────────────────────── */

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`))
  return m ? m[1] : null
}

function layer(svg, id) {
  const m = svg.match(new RegExp(`<g id="${id}"[^>]*>([\\s\\S]*?)</g>`))
  return m ? m[1] : ''
}

function pathRings(d) {
  const rings = []
  let cur = null
  const re = /([MLZ])\s*([-\d.]+)?[ ,]?([-\d.]+)?/gi
  let m
  while ((m = re.exec(d ?? ''))) {
    const cmd = m[1].toUpperCase()
    if (cmd === 'M') { cur = [[Number(m[2]), Number(m[3])]]; rings.push(cur) }
    else if (cmd === 'L') cur.push([Number(m[2]), Number(m[3])])
    else cur = null
  }
  return rings.filter((r) => r.length >= 3)
}

function polygonRing(points) {
  const n = points.trim().split(/[\s,]+/).map(Number)
  const out = []
  for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i], n[i + 1]])
  return out
}

function pathsOf(markup, cls) {
  const out = []
  for (const [tag] of markup.matchAll(/<path\b[^>]*>/g)) {
    if (cls && !new RegExp(`\\b${cls}\\b`).test(attr(tag, 'class') ?? '')) continue
    out.push({ tag, rings: pathRings(attr(tag, 'd')) })
  }
  return out
}

function readFloor(svg) {
  const rooms = []
  for (const [tag] of layer(svg, 'rooms').matchAll(/<polygon\b[^>]*>/g)) {
    rooms.push({
      id: attr(tag, 'id'), kind: attr(tag, 'data-kind'), name: attr(tag, 'data-name'),
      named: attr(tag, 'data-named') === '1', anchor: attr(tag, 'data-anchor'),
      ring: polygonRing(attr(tag, 'points')),
    })
  }
  const fixtures = layer(svg, 'fixtures')
  const exits = pathsOf(fixtures, 'fp-exit').map((p) => ({ id: attr(p.tag, 'id'), name: attr(p.tag, 'data-name'), rings: p.rings }))
  const lockers = pathsOf(fixtures, 'fp-lockers').flatMap((p) => p.rings)
  const stairs = pathsOf(layer(svg, 'stairs'), 'fp-stairs').flatMap((p) => p.rings)
  const treads = pathsOf(layer(svg, 'stairs'), 'fp-stairs-ink').flatMap((p) => p.rings)
  const doors = pathsOf(layer(svg, 'doors'), 'fp-door').flatMap((p) => p.rings)
  const walls = pathsOf(layer(svg, 'walls'), 'fp-wall').flatMap((p) => p.rings)
  const windows = pathsOf(layer(svg, 'walls'), 'fp-window').flatMap((p) => p.rings)
  const labels = []
  for (const m of layer(svg, 'labels').matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)) {
    labels.push({ room: attr(m[1], 'data-room'), x: Number(attr(m[1], 'x')), y: Number(attr(m[1], 'y')), text: m[2] })
  }
  return { rooms, exits, lockers, stairs, treads, doors, walls, windows, labels }
}

/* ── Geometry ───────────────────────────────────────────────────────────── */

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

function area(ring) {
  let a = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]
  return a / 2
}

function bbox(ring) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const [x, y] of ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
  return [x0, y0, x1, y1]
}

function dedupe(ring, min) {
  const out = []
  for (const p of ring) if (!out.length || dist(out[out.length - 1], p) >= min) out.push(p)
  while (out.length > 3 && dist(out[0], out[out.length - 1]) < min) out.pop()
  return out
}

function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const l2 = dx * dx + dy * dy
  if (!l2) return dist(p, a)
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2))
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
}

function dpOpen(pts, eps) {
  if (pts.length < 3) return pts.slice()
  let worst = 0, at = 0
  for (let i = 1; i < pts.length - 1; i += 1) {
    const d = segDist(pts[i], pts[0], pts[pts.length - 1])
    if (d > worst) { worst = d; at = i }
  }
  if (worst <= eps) return [pts[0], pts[pts.length - 1]]
  return dpOpen(pts.slice(0, at + 1), eps).slice(0, -1).concat(dpOpen(pts.slice(at), eps))
}

/** Douglas-Peucker on a closed ring, split at its two most distant corners. */
function simplify(ring, eps) {
  if (ring.length < 5) return ring.slice()
  let a = 0
  for (let i = 1; i < ring.length; i += 1) if (ring[i][0] + ring[i][1] < ring[a][0] + ring[a][1]) a = i
  let b = a, far = -1
  for (let i = 0; i < ring.length; i += 1) { const d = dist(ring[i], ring[a]); if (d > far) { far = d; b = i } }
  const turn = (from, to) => { const o = []; for (let i = from; ; i = (i + 1) % ring.length) { o.push(ring[i]); if (i === to) break } return o }
  const one = dpOpen(turn(a, b), eps)
  const two = dpOpen(turn(b, a), eps)
  return one.slice(0, -1).concat(two.slice(0, -1))
}

function edgeClass(a, b) {
  const dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1])
  if (dy <= Math.max(2, AXIS_SLOPE * dx) && dx >= dy) return 'H'
  if (dx <= Math.max(2, AXIS_SLOPE * dy)) return 'V'
  return 'D'
}

/**
 * A ring as a cycle of runs. An H run has one y (`val`), a V run one x; a D
 * run is a single slanted edge. `a` and `b` are the run's first and last
 * original corners.
 */
function runsOf(ring, opt) {
  const pts = simplify(dedupe(ring, 2.5), opt.eps ?? SIMPLIFY)
  if (pts.length < 3) return null
  const round = opt.arcs === false ? new Set() : roundEdges(pts)
  let els = pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length]
    const c = round.has(i) ? 'D' : edgeClass(a, b)
    const len = dist(a, b)
    return { c, a, b, len, round: round.has(i), val: c === 'H' ? (a[1] + b[1]) / 2 : c === 'V' ? (a[0] + b[0]) / 2 : 0, w: len }
  })
  const jog = opt.jog ?? JOG
  const chamfer = opt.chamfer ?? CHAMFER
  const join = (p, r) => ({ c: p.c, a: p.a, b: r.b, len: p.len + r.len, val: (p.val * p.w + r.val * r.w) / (p.w + r.w), w: p.w + r.w })
  for (let guard = 0; guard < 400; guard += 1) {
    const n = els.length
    if (n < 3) return null
    let done = false
    for (let i = 0; i < n && !done; i += 1) {
      const p = els[i], q = els[(i + 1) % n], r = els[(i + 2) % n]
      if (p.c !== 'D' && p.c === q.c) {
        /* Two edges of one wall. */
        const m = join(p, q)
        els = replace(els, i, 2, [m])
        done = true
      } else if (n > 4 && p.c !== 'D' && p.c === r.c && q.len < jog && Math.abs(p.val - r.val) < jog) {
        /* A step too small to be drawn on purpose. */
        els = replace(els, i, 3, [join(p, r)])
        done = true
      } else if (n > 6 && p.c !== 'D' && dent(els, i, jog)) {
        /* A nick or a bump too shallow to be a wall. */
        const m = dent(els, i, jog)
        els = replace(els, i, m + 2, [join(p, els[(i + m + 1) % n])])
        done = true
      } else if (n > 4 && p.c !== 'D' && r.c !== 'D' && p.c !== r.c && q.c === 'D' && !q.round && q.len < chamfer) {
        /* A pen corner. */
        els = replace(els, i, 3, [p, r])
        done = true
      }
    }
    if (!done) break
  }
  return els.length >= 3 ? els : null
}

/**
 * How many runs after els[i] form a shallow dent that ends on the same line
 * els[i] is on (2 or 3), or 0. `depth` is how far it may leave the line.
 */
function dent(els, i, jog) {
  const n = els.length
  const p = els[i]
  for (const m of [2, 3]) {
    if (n < m + 4) continue
    const r = els[(i + m + 1) % n]
    if (r.c !== p.c || Math.abs(p.val - r.val) >= jog) continue
    let len = 0, deep = 0, round = false
    for (let k = 1; k <= m; k += 1) {
      const e = els[(i + k) % n]
      len += e.len
      round = round || e.round
      for (const pt of [e.a, e.b]) deep = Math.max(deep, Math.abs((p.c === 'H' ? pt[1] : pt[0]) - p.val))
    }
    if (!round && len < DENT_LENGTH && deep < DENT_DEPTH) return m
  }
  return 0
}

/**
 * Edges that belong to a drawn curve: three or more corners in a row that all
 * turn the same way by a moderate angle, joined by short edges. They are kept
 * out of the ruler pass, or the top of an apse would be read as a flat wall.
 */
function roundEdges(pts) {
  const n = pts.length
  const out = new Set()
  if (n < 5) return out
  const turn = pts.map((b, i) => {
    const a = pts[(i + n - 1) % n], c = pts[(i + 1) % n]
    const t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])
    return Math.atan2(Math.sin(t), Math.cos(t))
  })
  const curvy = turn.map((t, i) => {
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n]
    return Math.abs(t) > 0.15 && Math.abs(t) < 1.1 && Math.min(dist(a, b), dist(b, c)) < 95 ? Math.sign(t) : 0
  })
  let start = curvy.findIndex((c, i) => c !== curvy[(i + n - 1) % n])
  if (start < 0) start = 0
  for (let k = 0; k < n; ) {
    const i = (start + k) % n
    let len = 1
    while (len < n && curvy[(i + len) % n] === curvy[i]) len += 1
    if (curvy[i] !== 0 && len >= 3) {
      let total = 0
      for (let j = 0; j < len; j += 1) total += Math.abs(turn[(i + j) % n])
      /* Edges between the curvy corners, and one each side when it is short enough to be part of the bend. */
      if (total > 0.7) for (let j = 0; j < len - 1; j += 1) out.add((i + j) % n)
    }
    k += len
  }
  return out
}

function replace(els, at, count, by) {
  const n = els.length
  const out = []
  const gone = new Set()
  for (let k = 0; k < count; k += 1) gone.add((at + k) % n)
  for (let i = 0; i < n; i += 1) {
    if (i === at) out.push(...by)
    if (!gone.has(i)) out.push(els[i])
  }
  /* Keep the cycle in order when the replaced span wrapped past the end. */
  if (at + count > n) {
    const shift = out.indexOf(by[0])
    return out.slice(shift).concat(out.slice(0, shift))
  }
  return out
}

/** Gives every run of one direction the line its cluster settled on. */
function cluster(runs) {
  const sorted = runs.slice().sort((p, q) => p.val - q.val)
  const lines = []
  let group = []
  const flush = () => {
    if (!group.length) return
    split(group)
    group = []
  }
  const split = (g) => {
    if (g[g.length - 1].val - g[0].val > LINE_SPAN && g.length > 1) {
      let at = 1, gap = -1
      for (let i = 1; i < g.length; i += 1) { const d = g[i].val - g[i - 1].val; if (d > gap) { gap = d; at = i } }
      split(g.slice(0, at)); split(g.slice(at))
      return
    }
    let w = 0, s = 0
    for (const r of g) { w += r.w; s += r.val * r.w }
    const line = Math.round(s / w)
    lines.push(line)
    for (const r of g) r.line = line
  }
  for (const r of sorted) {
    if (group.length && r.val - group[group.length - 1].val > LINE_GAP) flush()
    group.push(r)
  }
  flush()
  return lines
}

function fitCircle(pts) {
  let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0, sz = 0
  const n = pts.length
  for (const [x, y] of pts) {
    const z = x * x + y * y
    sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sxz += x * z; syz += y * z; sz += z
  }
  /* Solve [sxx sxy sx; sxy syy sy; sx sy n] [A B C]' = [sxz syz sz]' */
  const m = [[sxx, sxy, sx, sxz], [sxy, syy, sy, syz], [sx, sy, n, sz]]
  for (let i = 0; i < 3; i += 1) {
    let p = i
    for (let k = i + 1; k < 3; k += 1) if (Math.abs(m[k][i]) > Math.abs(m[p][i])) p = k
    if (Math.abs(m[p][i]) < 1e-9) return null
    ;[m[i], m[p]] = [m[p], m[i]]
    for (let k = i + 1; k < 3; k += 1) { const f = m[k][i] / m[i][i]; for (let j = i; j < 4; j += 1) m[k][j] -= f * m[i][j] }
  }
  const C = m[2][3] / m[2][2]
  const B = (m[1][3] - m[1][2] * C) / m[1][1]
  const A = (m[0][3] - m[0][2] * C - m[0][1] * B) / m[0][0]
  const cx = A / 2, cy = B / 2
  const r2 = C + cx * cx + cy * cy
  if (!(r2 > 0)) return null
  const r = Math.sqrt(r2)
  let worst = 0
  for (const p of pts) worst = Math.max(worst, Math.abs(dist(p, [cx, cy]) - r))
  return { cx, cy, r, worst }
}

/** The circle through three points. */
function through([a, b, c]) {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]))
  if (Math.abs(d) < 1e-6) return null
  const A = a[0] * a[0] + a[1] * a[1], B = b[0] * b[0] + b[1] * b[1], C = c[0] * c[0] + c[1] * c[1]
  const cx = (A * (b[1] - c[1]) + B * (c[1] - a[1]) + C * (a[1] - b[1])) / d
  const cy = (A * (c[0] - b[0]) + B * (a[0] - c[0]) + C * (b[0] - a[0])) / d
  return { cx, cy, r: dist(a, [cx, cy]), worst: 0 }
}

/** A slanted chain as a true arc through its two ends, or null when it is not one. */
function arc(chain, drawn) {
  if (chain.length < (drawn ? 3 : 4)) return null
  const c = chain.length === 3 ? through(chain) : fitCircle(chain)
  if (!c || c.r < 10 || c.r > 520 || c.worst > Math.max(ARC_FIT, c.r * 0.08)) return null
  const ang = (p) => Math.atan2(p[1] - c.cy, p[0] - c.cx)
  let sweep = 0
  for (let i = 1; i < chain.length; i += 1) {
    let d = ang(chain[i]) - ang(chain[i - 1])
    while (d > Math.PI) d -= 2 * Math.PI
    while (d < -Math.PI) d += 2 * Math.PI
    sweep += d
  }
  if (Math.abs(sweep) < 0.6) return null
  const steps = Math.max(3, Math.ceil(Math.abs(sweep) / 0.12))
  const a0 = ang(chain[0])
  const r0 = dist(chain[0], [c.cx, c.cy]), r1 = dist(chain[chain.length - 1], [c.cx, c.cy])
  const out = []
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps
    const r = r0 + (r1 - r0) * t
    out.push([c.cx + Math.cos(a0 + sweep * t) * r, c.cy + Math.sin(a0 + sweep * t) * r])
  }
  return out
}

/**
 * A chain that keeps turning one way, redrawn as a smooth curve through a
 * few of its points. Null when it changes direction (a zigzag, a slanted wall).
 */
function spline(chain) {
  const pts = dpOpen(chain, 2.4)
  if (pts.length < 4) return null
  let sign = 0, total = 0
  for (let i = 1; i < pts.length - 1; i += 1) {
    const t0 = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0])
    const t1 = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0])
    const t = Math.atan2(Math.sin(t1 - t0), Math.cos(t1 - t0))
    if (Math.abs(t) < 0.06) continue
    if (sign && Math.sign(t) !== sign) return null
    sign = Math.sign(t)
    total += Math.abs(t)
  }
  if (total < 0.7) return null
  const out = []
  const at = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))]
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2)
    const steps = Math.max(2, Math.ceil(dist(p1, p2) / 9))
    for (let k = i === 0 ? 1 : 0; k < steps; k += 1) {
      const t = k / steps, t2 = t * t, t3 = t2 * t
      out.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t3)))
    }
  }
  return out
}

/** The ring the runs describe once every run sits on its line. */
function rebuild(els) {
  const n = els.length
  const pos = (e) => (e.line ?? e.val)
  const corner = (p, q) => {
    const at = p.b
    if (p.c === 'H' && q.c === 'V') return [pos(q), pos(p)]
    if (p.c === 'V' && q.c === 'H') return [pos(p), pos(q)]
    if (p.c === 'H' && q.c === 'H') return null
    if (p.c === 'V' && q.c === 'V') return null
    if (p.c === 'H') return [at[0], pos(p)]
    if (q.c === 'H') return [at[0], pos(q)]
    if (p.c === 'V') return [pos(p), at[1]]
    if (q.c === 'V') return [pos(q), at[1]]
    return [at[0], at[1]]
  }
  /* corners[i] sits between els[i] and els[i + 1]. */
  const corners = els.map((p, i) => {
    const q = els[(i + 1) % n]
    const c = corner(p, q)
    if (c) return [c]
    /* Two parallel runs meeting without a wall between them: keep the step. */
    return p.c === 'H' ? [[p.b[0], pos(p)], [p.b[0], pos(q)]] : [[pos(p), p.b[1]], [pos(q), p.b[1]]]
  })
  /* Start after a run that is not slanted, so slanted chains are never cut by the seam. */
  let start = els.findIndex((e) => e.c !== 'D')
  if (start < 0) start = 0
  const out = []
  let i = 0
  while (i < n) {
    const k = (start + i) % n
    const e = els[(k + 1) % n]
    out.push(...corners[k])
    if (e.c === 'D') {
      /* Collect the whole slanted chain that starts after this corner. */
      let len = 1
      while (len < n && els[(k + 1 + len) % n].c === 'D') len += 1
      let drawn = true
      for (let j = 0; j < len; j += 1) if (!els[(k + 1 + j) % n].round) drawn = false
      if (len >= 3 || (drawn && len >= 2)) {
        const chain = [corners[k][corners[k].length - 1]]
        for (let j = 0; j < len; j += 1) chain.push(corners[(k + 1 + j) % n][0])
        const smooth = arc(chain, drawn)
        if (smooth) {
          out.push(...smooth)
          i += len
          continue
        }
        /* A bend that is not round enough for a circle: keep its shape, lose the shake. */
        const bend = spline(chain)
        if (bend) {
          out.push(...bend)
          i += len
          continue
        }
        /* Not a curve at all: a slanted wall drawn with a shaky hand. Keep its real corners only. */
        const straight = dpOpen(chain, 7)
        out.push(...straight.slice(1, -1))
        i += len
        continue
      }
    }
    i += 1
  }
  return tidy(out)
}

function tidy(ring) {
  let pts = dedupe(ring.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]), 0.6)
  for (let guard = 0; guard < 6; guard += 1) {
    const out = []
    const n = pts.length
    for (let i = 0; i < n; i += 1) {
      const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n]
      const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
      const dot = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])
      /* Drop a point on a straight line, and a spike that folds back on itself. */
      if (Math.abs(cross) < 0.5 && (dot > 0 || dist(a, c) < 1)) continue
      const la = dist(a, b), lc = dist(b, c)
      if (dot < 0 && Math.abs(cross) < 0.45 * la * lc) continue
      out.push(b)
    }
    if (out.length === pts.length) break
    pts = out
    if (pts.length < 3) return null
  }
  if (pts.length < 3) return null
  let around = 0
  for (let i = 0; i < pts.length; i += 1) around += dist(pts[i], pts[(i + 1) % pts.length])
  const a = Math.abs(area(pts))
  /* A ring thinner than a pen line is what is left of a detail that closed up. */
  return a >= 40 && (2 * a) / around >= 1.6 ? pts : null
}

/** Nearest known line within reach, or the value itself. */
function snapTo(lines, v, reach) {
  let best = v, d = reach
  for (const l of lines) { const dd = Math.abs(l - v); if (dd <= d) { d = dd; best = l } }
  return best
}

function boxLike(ring) {
  const [x0, y0, x1, y1] = bbox(ring)
  const full = (x1 - x0) * (y1 - y0)
  return full > 0 && Math.abs(area(ring)) / full > 0.84
}

function box(x0, y0, x1, y1) {
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
}

/* ── One floor ──────────────────────────────────────────────────────────── */

function straighten(floor) {
  const jobs = []
  const add = (ring, kind, opt = {}) => {
    const job = { kind, ring, opt, els: runsOf(ring, opt), out: null }
    jobs.push(job)
    return job
  }
  const rooms = floor.rooms.map((r) => ({ ...r, job: add(r.ring, 'room') }))
  const walls = floor.walls.map((r) => add(r, 'wall'))
  const exits = floor.exits.map((e) => ({ ...e, jobs: e.rings.map((r) => add(r, 'exit')) }))
  const flights = floor.stairs.map((r) => ({ src: r, job: add(r, 'stairs') }))

  const hs = [], vs = []
  for (const j of jobs) for (const e of j.els ?? []) { if (e.c === 'H') hs.push(e); else if (e.c === 'V') vs.push(e) }
  const hLines = cluster(hs)
  const vLines = cluster(vs)
  for (const j of jobs) j.out = j.els ? rebuild(j.els) : null

  /* Small boxes take the lines the walls settled on. */
  const snapBox = (ring, min) => {
    let [x0, y0, x1, y1] = bbox(ring)
    x0 = snapTo(vLines, x0, 5); x1 = snapTo(vLines, x1, 5); y0 = snapTo(hLines, y0, 5); y1 = snapTo(hLines, y1, 5)
    if (x1 - x0 < min) { const c = (x0 + x1) / 2; x0 = Math.round(c - min / 2); x1 = x0 + min }
    if (y1 - y0 < min) { const c = (y0 + y1) / 2; y0 = Math.round(c - min / 2); y1 = y0 + min }
    return box(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1))
  }
  const loose = (ring, min) => {
    if (boxLike(ring)) return snapBox(ring, min)
    const els = runsOf(ring, { jog: 4, chamfer: 5, eps: 2 })
    if (!els) return null
    for (const e of els) { if (e.c === 'H') e.line = snapTo(hLines, e.val, 4); else if (e.c === 'V') e.line = snapTo(vLines, e.val, 4) }
    for (const e of els) if (e.c !== 'D') e.line = Math.round(e.line)
    return rebuild(els)
  }
  /* A window is drawn as two or three strips across the wall. Strips that
     lie on each other are one window: a gap in the wall with a bar in it. */
  const panes = []
  for (const r of floor.windows) {
    const [x0, y0, x1, y1] = bbox(r)
    const w = x1 - x0, h = y1 - y0
    if (Math.max(w, h) < 14) continue
    panes.push({ flat: w >= h, x0, y0, x1, y1, group: panes.length })
  }
  const find = (i) => { while (panes[i].group !== i) i = panes[i].group; return i }
  const NEAR = 9
  for (let i = 0; i < panes.length; i += 1) for (let j = i + 1; j < panes.length; j += 1) {
    const a = panes[i], b = panes[j]
    if (a.x0 - NEAR < b.x1 && b.x0 - NEAR < a.x1 && a.y0 - NEAR < b.y1 && b.y0 - NEAR < a.y1) panes[find(i)].group = find(j)
  }
  const groups = new Map()
  panes.forEach((p, i) => {
    const g = find(i)
    const m = groups.get(g) ?? { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
    m.x0 = Math.min(m.x0, p.x0); m.y0 = Math.min(m.y0, p.y0); m.x1 = Math.max(m.x1, p.x1); m.y1 = Math.max(m.y1, p.y1)
    groups.set(g, m)
  })
  const slots = [...groups.values()]
    .map((g) => ((g.x1 - g.x0) >= (g.y1 - g.y0) ? { flat: true, a: g.x0, b: g.x1, val: (g.y0 + g.y1) / 2, thick: g.y1 - g.y0, w: g.x1 - g.x0 } : { flat: false, a: g.y0, b: g.y1, val: (g.x0 + g.x1) / 2, thick: g.x1 - g.x0, w: g.y1 - g.y0 }))
    .filter((g) => g.w >= 18 && g.w <= WINDOW_MAX)
  cluster(slots.filter((p) => p.flat))
  cluster(slots.filter((p) => !p.flat))
  const windows = [], bars = []
  for (const p of slots) {
    const t = Math.max(WINDOW, Math.min(26, Math.round(p.thick / 2) * 2)) / 2
    const a = Math.round(p.a), b = Math.round(p.b)
    windows.push(p.flat ? box(a, p.line - t, b, p.line + t) : box(p.line - t, a, p.line + t, b))
    bars.push(p.flat ? box(a, p.line - 1.5, b, p.line + 1.5) : box(p.line - 1.5, a, p.line + 1.5, b))
  }
  const lockers = floor.lockers.map((r) => loose(r, 8)).filter(Boolean)

  /* Which way each flight climbs: the traced tread strips say. */
  const stairs = []
  for (const f of flights) {
    const ring = f.job.out
    if (!ring) continue
    const [x0, y0, x1, y1] = bbox(f.src)
    let tall = 0, wide = 0
    for (const t of floor.treads) {
      const [a, b, c, d] = bbox(t)
      const mx = (a + c) / 2, my = (b + d) / 2
      if (mx < x0 || mx > x1 || my < y0 || my > y1) continue
      if (d - b > (c - a) * 1.6) tall += 1; else if (c - a > (d - b) * 1.6) wide += 1
    }
    const upright = tall === wide ? (x1 - x0) >= (y1 - y0) : tall > wide
    stairs.push({ ring, upright })
  }

  return {
    rooms: rooms.filter((r) => r.job.out).map((r) => ({ ...r, ring: r.job.out })),
    walls: walls.map((j) => j.out).filter(Boolean),
    exits: exits.map((e) => ({ ...e, rings: e.jobs.map((j) => j.out).filter(Boolean) })).filter((e) => e.rings.length),
    windows, bars, lockers, stairs,
    doors: floor.doors,
    labels: floor.labels,
    lines: { h: hLines.length, v: vLines.length },
  }
}

/**
 * The glazed apse at the left end of the top corridor on P3, P4 and P5. The
 * trace read its glass as door lines, so on P3 and P4 the corridor ended in a
 * box. Here it is drawn from the hand drawing: two arcs round one centre, the
 * outer one running into the flat wall over the corridor.
 */
const APSE = { top: { 3: 693, 4: 693, 5: 695 }, cx: 128.1, cy: 763, inner: 62.3, outer: 70.6, x: 103 }

function apse(n, f) {
  const top = APSE.top[n]
  if (!top) return
  const { cx, cy, x } = APSE
  /* Points down the left side of a circle, from height y0 to height y1. */
  const down = (r, y0, y1) => {
    const a0 = Math.PI + Math.asin((cy - y0) / r), a1 = Math.PI - Math.asin((y1 - cy) / r)
    return Array.from({ length: 21 }, (_, i) => a0 + ((a1 - a0) * i) / 20).map((a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r])
  }
  const low = (r) => cy + Math.sqrt(r * r - (cx - x) ** 2)
  const glass = down(APSE.inner, 2 * cy - low(APSE.inner), low(APSE.inner))
  const back = down(APSE.outer, top, low(APSE.outer)).reverse()
  const near = ([px, py]) => px < 111 && py > 685 && py < 831

  /* The flat wall over the corridor: two boxes on P3 and P4; on P5 the first one belongs to a long outline. */
  const flats = f.walls.filter((w) => w.length === 4 && w.every(([px, py]) => px < 520 && py > 690 && py < 730))
  const under = bbox(flats[0])[3]
  for (const w of flats) for (const p of w) if (p[1] < under - 5) p[1] = top
  const first = flats.find((w) => w.some(near))
  if (first) {
    const right = bbox(first)[2]
    first.splice(0, 4, [right, top], [right, under], [x, under], ...glass, ...back)
  } else {
    const w = f.walls.find((ring) => ring.filter(near).length > 12)
    const a = w.findIndex((p, i) => near(p) && i > 60), b = w.length - 1 - w.slice().reverse().findIndex(near)
    w.splice(a, b - a + 1, ...back)
  }

  /* The corridor stops at that wall and follows the glass. */
  const hall = f.rooms.find((r) => OPEN_KINDS.has(r.kind) && r.ring.some(near))
  const rest = hall.ring.filter((p) => !near(p) && !(p[0] < 520 && p[1] < under - 1) && !(p[0] < 500 && Math.abs(p[1] - under) < 1))
  hall.ring = [...rest, [x, rest[rest.length - 1][1]], ...glass.slice().reverse(), [x, under]]
}

/* ── Writing ────────────────────────────────────────────────────────────── */

const num = (v) => (Math.round(v * 10) / 10).toString()
const ringD = (ring) => `M${ring.map(([x, y]) => `${num(x)} ${num(y)}`).join('L')}Z`
const pathD = (rings) => rings.map(ringD).join('')
const points = (ring) => ring.map(([x, y]) => `${num(x)},${num(y)}`).join(' ')
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const ccw = (ring) => (area(ring) < 0 ? ring.slice().reverse() : ring)

function hatch(id, bg, ink) {
  return `<pattern id="fp-hatch-${id}" class="fp-hatch fp-hatch--${id}" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect class="fp-hatch-bg" width="26" height="26" fill="${bg}"/><rect class="fp-hatch-ink" width="9" height="26" fill="${ink}"/></pattern>`
}

function write(n, f) {
  const all = [...f.rooms.map((r) => r.ring), ...f.walls]
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const r of all) { const b = bbox(r); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]) }
  const bounds = [Math.floor(x0), Math.floor(y0), Math.ceil(x1), Math.ceil(y1)]
  const body = pathD(all.map(ccw))
  const out = []
  out.push('<?xml version="1.0" encoding="UTF-8"?>')
  out.push(`<!-- Gorka Guesser floor plan P${n}, straightened. Generated by scripts/maps/straighten-floors.mjs from the trace in public/maps/svg. Edit scripts/maps/overrides.json, re-run trace-floors.mjs and then this, rather than editing this file. Same 2000 x 2000 space as the PNG, so coordinates never move. -->`)
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2000 2000" width="2000" height="2000" data-floor="${n}" data-bounds="${bounds.join(' ')}">`)
  out.push('<defs>')
  for (const id of ['niedostepne', 'nieistniejace', 'wc', 'wyjscie']) out.push(hatch(id, LOOK[id].bg, LOOK[id].ink))
  out.push(`<pattern id="fp-treads-v" class="fp-treads" width="${TREAD}" height="${TREAD}" patternUnits="userSpaceOnUse"><rect width="${TREAD}" height="${TREAD}" fill="#f3e6cf"/><rect width="3" height="${TREAD}" fill="${INK}"/></pattern>`)
  out.push(`<pattern id="fp-treads-h" class="fp-treads" width="${TREAD}" height="${TREAD}" patternUnits="userSpaceOnUse"><rect width="${TREAD}" height="${TREAD}" fill="#f3e6cf"/><rect width="${TREAD}" height="3" fill="${INK}"/></pattern>`)
  out.push(`<pattern id="fp-grid-szafki" class="fp-grid" width="15" height="15" patternUnits="userSpaceOnUse"><rect width="15" height="15" fill="#8fe6f5"/><path d="M0 0H15M0 0V15" stroke="${INK}" stroke-width="2.4" fill="none"/></pattern>`)
  out.push('</defs>')
  if (!FLAT) {
    out.push('<g id="sticker" class="fp-sticker" stroke-linejoin="round">')
    out.push(`<path class="fp-shadow" transform="translate(12 14)" fill="#12052b" stroke="#12052b" stroke-width="40" opacity="0.6" d="${body}"/>`)
    out.push(`<path class="fp-halo" fill="${CREAM}" stroke="${CREAM}" stroke-width="40" d="${body}"/>`)
    out.push('</g>')
  }
  out.push(`<g id="base"><path class="fp-base" fill="${INK}" stroke="${INK}" stroke-width="14" stroke-linejoin="miter" stroke-miterlimit="2" d="${body}"/></g>`)
  out.push('<g id="rooms">')
  /* Open floors first, so the outlined rooms draw their ink over the seams. */
  const ordered = f.rooms.filter((r) => OPEN_KINDS.has(r.kind)).concat(f.rooms.filter((r) => !OPEN_KINDS.has(r.kind)))
  for (const r of ordered) {
    const look = LOOK[r.kind] ?? LOOK.pomieszczenie
    const open = OPEN_KINDS.has(r.kind)
    const stroke = open ? `stroke="${look.fill}" stroke-width="5"` : `stroke="${INK}" stroke-width="5" stroke-linejoin="miter" stroke-miterlimit="2"`
    out.push(`<polygon id="${r.id}" class="fp-room fp-room--${r.kind}" data-kind="${r.kind}" data-name="${esc(r.name ?? '')}"${r.named ? ' data-named="1"' : ''} data-anchor="${r.anchor ?? ''}" fill="${look.fill}" ${stroke} points="${points(r.ring)}"/>`)
  }
  out.push('</g>')
  out.push('<g id="fixtures">')
  for (const e of f.exits) out.push(`<path id="${e.id}" class="fp-exit" data-kind="wyjscie" data-name="${esc(e.name ?? 'Wyjście')}" fill="${LOOK.wyjscie.fill}" stroke="${INK}" stroke-width="5" d="${pathD(e.rings)}"/>`)
  if (f.lockers.length) out.push(`<path class="fp-lockers" data-kind="szafki" data-name="Szafki" fill="url(#fp-grid-szafki)" stroke="${INK}" stroke-width="4" d="${pathD(f.lockers)}"/>`)
  out.push('</g>')
  out.push('<g id="stairs">')
  const up = f.stairs.filter((s) => s.upright), side = f.stairs.filter((s) => !s.upright)
  if (up.length) out.push(`<path class="fp-stairs fp-stairs--v" fill="url(#fp-treads-v)" stroke="${INK}" stroke-width="4" d="${pathD(up.map((s) => s.ring))}"/>`)
  if (side.length) out.push(`<path class="fp-stairs fp-stairs--h" fill="url(#fp-treads-h)" stroke="${INK}" stroke-width="4" d="${pathD(side.map((s) => s.ring))}"/>`)
  out.push('</g>')
  out.push('<g id="doors"></g>')
  out.push('<g id="walls">')
  out.push(`<path class="fp-wall" fill="${INK}" fill-rule="evenodd" stroke="${INK}" stroke-width="3" stroke-linejoin="miter" stroke-miterlimit="2" d="${pathD(f.walls)}"/>`)
  if (f.windows.length) out.push(`<path class="fp-window" fill="#fff8ec" stroke="${INK}" stroke-width="3" d="${pathD(f.windows)}"/>`)
  if (f.bars.length) out.push(`<path class="fp-window-bar" fill="${INK}" d="${pathD(f.bars)}"/>`)
  out.push('</g>')
  out.push('<g id="labels" font-family="sans-serif" font-size="26" font-weight="700" text-anchor="middle" fill="#141118">')
  if (WITH_LABELS) for (const l of f.labels) out.push(`<text class="fp-label" data-room="${l.room}" x="${l.x}" y="${l.y}">${esc(l.text)}</text>`)
  out.push('</g>')
  out.push('</svg>')
  return { svg: out.join('\n') + '\n', bounds }
}

/* ── Run ────────────────────────────────────────────────────────────────── */

mkdirSync(OUT_DIR, { recursive: true })
const report = {}
for (const n of FLOORS) {
  const src = join(IN_DIR, `gg_floor_${n}.svg`)
  if (!existsSync(src)) continue
  const traced = readFloor(readFileSync(src, 'utf8'))
  const clean = straighten(traced)
  apse(n, clean)
  const { svg, bounds } = write(n, clean)
  writeFileSync(join(OUT_DIR, `gg_floor_${n}.svg`), svg)
  const before = traced.rooms.reduce((s, r) => s + r.ring.length, 0) + traced.walls.reduce((s, r) => s + r.length, 0)
  const after = clean.rooms.reduce((s, r) => s + r.ring.length, 0) + clean.walls.reduce((s, r) => s + r.length, 0)
  report[n] = {
    bounds,
    rooms: clean.rooms.length,
    lostRooms: traced.rooms.length - clean.rooms.length,
    corners: { before, after },
    lines: clean.lines,
    labels: clean.rooms.filter((r) => r.named || r.kind === 'wc' || r.kind === 'klatka' || r.kind === 'klasa').map((r) => ({ id: r.id, kind: r.kind, name: r.name, at: (r.anchor ?? '').split(' ').map(Number) })),
    exits: clean.exits.map((e) => { const b = bbox(e.rings[0]); return [Math.round((b[0] + b[2]) / 2), Math.round((b[1] + b[3]) / 2)] }),
  }
  console.log(`P${n}: ${clean.rooms.length} rooms, corners ${before} -> ${after}, lines ${clean.lines.h} + ${clean.lines.v}, size ${(svg.length / 1024).toFixed(1)} KB`)
}
writeFileSync(join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 1))
