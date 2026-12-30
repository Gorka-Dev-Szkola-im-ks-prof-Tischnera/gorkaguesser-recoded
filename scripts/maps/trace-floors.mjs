#!/usr/bin/env node
/**
 * Traces the hand-drawn floor-plan PNGs into layered SVG floor plans.
 *
 *   node scripts/maps/trace-floors.mjs            # all five floors
 *   node scripts/maps/trace-floors.mjs 3          # one floor
 *   node scripts/maps/trace-floors.mjs 3 --debug /tmp/out   # plus mask PNGs
 *
 * Input:  scripts/maps/drawings/gg_floor_N.png (2000 x 2000, the plan the game scores in)
 * Output: public/maps/svg/gg_floor_N.svg, viewBox 0 0 2000 2000, so a guess
 *         at (x, y) in the PNG is the same (x, y) in the SVG. Nothing moves.
 *
 * Then run `node scripts/maps/build-floor-data.mjs` to refresh the TS data
 * module that lib/floorPlans.ts reads.
 *
 * ── How the trace works ─────────────────────────────────────────────────────
 * The drawings show a wall as two dark outlines with white between them. So a
 * wall body is a white region that is completely enclosed by dark strokes and
 * narrow (its largest inscribed circle is small), while a room or a corridor is
 * a wide region. That topological test is much more robust than stroke width,
 * which varies between 3 and 6 px across the sheets.
 *
 * Narrow regions that are bounded mostly by thin strokes are not walls:
 *   - compact ones are closed door swings (doors layer),
 *   - stacks of many parallel strips wider than a wall are stair flights
 *     (stairs layer),
 *   - the rest are window panes, which join the wall (class fp-window).
 *
 * The coloured markings become rooms: every enclosed space is segmented by
 * closing the doorways, and takes the category whose colour covers it
 * (purple outline = klasa, orange hatch = niedostępne, grey hatch =
 * nieistniejące, red hatch = wc). Green hatch (wyjście) and blue grids
 * (szafki) are zones inside a space, so they go to the fixtures layer.
 *
 * Hand corrections live in scripts/maps/overrides.json and are applied on
 * every run, so the SVG can always be regenerated: forced stairs, regions to
 * keep out of the walls, extra wall boxes, carves and room names.
 *
 *   carve  [{ at: [x, y], kind, within?, grow?, why }]   a room the doorway
 *          closing cannot separate (a hatched room open along a whole side,
 *          a classroom behind a gap wider than a door). Takes the area of
 *          `kind`'s colour around `at` (clipped to `within`, a box) as a room
 *          of its own. [{ x, y, w, h, kind, why }] takes a box instead, for a
 *          classroom whose purple outline never closes.
 *   rooms  { "<id>": { at: [x, y], name?, kind?, why? } }  names (and, when
 *          needed, the kind of) the room that contains `at`. A named room
 *          gets data-named="1" and a label in the labels layer. Key the entry
 *          by the room id for readability; matching is by `at`, so ids may
 *          shift between traces without breaking it.
 *
 * `node scripts/maps/overlay-check.mjs <outDir>` then checks every room's
 * kind against the PNG's colours and fails on any disagreement.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  loadRGBA, saveRGBA, components, chamfer, dilate, erode,
  traceOuter, simplifyRing, ringPath,
} from './raster.mjs'
import {
  COLOUR_KINDS, SPACE_COLOUR_KINDS, classify, colourAreas, despeckle, fillHoles, maskOf, not,
} from './colours.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const OVERRIDES = JSON.parse(readFileSync(join(ROOT, 'scripts/maps/overrides.json'), 'utf8'))

/* ── Tunables (plan pixels; 25 px = 1 m) ───────────────────────────────── */

/** Largest inscribed radius of a white region that can still be a wall body. */
const WALL_MAX_R = 26
/** A thin-bounded narrow region this compact (area / r^2) is a door swing. */
const DOOR_COMPACTNESS = 12
/** A thin-bounded strip longer than this many times its width is a double-stroke partition. */
const THIN_WALL_ASPECT = 9
/** ... and at least this wide inside. Window panes stop at about 9. */
const DOOR_MIN_R = 11
/** A stack of strips is a stair flight when its short side is at least this. */
const STAIR_MIN_SPAN = 56
/** ... and it has at least this many strips. */
const STAIR_MIN_STRIPS = 4
/** A leftover stroke at least this long is a wall drawn as a single line. */
const LONG_STROKE = 80
/** Half the widest doorway: closing gaps this wide separates the rooms. */
const DOOR_HALF_WIDTH = 27
/** Gap in the outer wall the footprint closes over (radius, px). */
const FOOTPRINT_CLOSE = 60
/** How far a carved room may grow past its colour to reach its walls (px). */
const CARVE_GROW = 12
/** Rooms smaller than this (px^2, about 1.3 m^2) are cavities, not rooms. */
const MIN_ROOM_AREA = 800
/** Polygon simplification tolerance for walls and rooms. */
const EPS_WALL = 1.2
const EPS_ROOM = 2.0
const EPS_DETAIL = 0.9

const KIND_LABEL = {
  klasa: 'Klasa',
  wc: 'WC',
  niedostepne: 'Niedostępne',
  nieistniejace: 'Nieistniejące',
  korytarz: 'Korytarz',
  pomieszczenie: 'Pomieszczenie',
  klatka: 'Klatka schodowa',
  wyjscie: 'Wyjście',
  szafki: 'Szafki',
}

/* ── Helpers ───────────────────────────────────────────────────────────── */

function and(a, b) { const m = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) m[i] = a[i] && b[i] ? 1 : 0; return m }
function or(a, b) { const m = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) m[i] = a[i] || b[i] ? 1 : 0; return m }

function fillRect(mask, W, r, v = 1) {
  for (let y = Math.max(0, r.y); y < r.y + r.h; y++) for (let x = Math.max(0, r.x); x < r.x + r.w; x++) mask[y * W + x] = v
}

function inRect(x, y, r) { return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h }

/**
 * Every boundary of a mask as rings: the outer outline of each piece and of
 * each hole, so an even-odd fill of all of them reproduces the mask exactly,
 * nested islands included.
 */
function maskRings(mask, W, H, eps, minArea = 0) {
  const rings = []
  const fg = components(mask, W, H, 8)
  for (let l = 1; l <= fg.count; l++) {
    if (fg.area[l] < minArea) continue
    const r = simplifyRing(traceOuter(fg.labels, W, H, l, fg.first[l], 8), eps)
    if (r.length >= 3) rings.push(r)
  }
  const bg = components(not(mask), W, H, 4)
  for (let l = 1; l <= bg.count; l++) {
    if (bg.x0[l] === 0 || bg.y0[l] === 0 || bg.x1[l] === W - 1 || bg.y1[l] === H - 1) continue
    if (bg.area[l] < minArea) continue
    const r = simplifyRing(traceOuter(bg.labels, W, H, l, bg.first[l], 4), eps)
    if (r.length >= 3) rings.push(r)
  }
  return rings
}

/** Outer outline of every piece of a mask (no holes), with its pixel stats. */
function pieceRings(mask, W, H, eps, minArea = 0) {
  const cc = components(mask, W, H, 8)
  const out = []
  for (let l = 1; l <= cc.count; l++) {
    if (cc.area[l] < minArea) continue
    const ring = simplifyRing(traceOuter(cc.labels, W, H, l, cc.first[l], 8), eps)
    if (ring.length >= 3) out.push({ ring, area: cc.area[l], bbox: [cc.x0[l], cc.y0[l], cc.x1[l] + 1, cc.y1[l] + 1] })
  }
  return out
}

/**
 * The pixels a `carve` override claims. Either
 *   { at: [x, y], kind }        the area of `kind`'s colour (hatch or closed
 *                               outline) that contains the point, or
 *   { x, y, w, h, kind }        a box, for a classroom whose outline never
 *                               closes.
 */
function carveRegion(c, kindMasks, W, H) {
  const region = new Uint8Array(W * H)
  if (c.at) {
    const idx = COLOUR_KINDS.indexOf(c.kind)
    if (idx < 0) throw new Error(`carve at ${c.at}: ${c.kind} has no colour to follow; give a box instead`)
    const cc = components(kindMasks[idx], W, H, 8)
    const l = cc.labels[c.at[1] * W + c.at[0]]
    if (!l) throw new Error(`carve at ${c.at}: no ${c.kind} colour there`)
    for (let i = 0; i < region.length; i++) if (cc.labels[i] === l) region[i] = 1
    if (c.within) {
      const keep = new Uint8Array(W * H)
      fillRect(keep, W, c.within, 1)
      for (let i = 0; i < region.length; i++) if (!keep[i]) region[i] = 0
    }
  } else {
    fillRect(region, W, c, 1)
  }
  return region
}

/* ── One floor ─────────────────────────────────────────────────────────── */

async function traceFloor(floor, debugDir) {
  const src = join(ROOT, `scripts/maps/drawings/gg_floor_${floor}.png`)
  const { data, W, H } = await loadRGBA(src)
  const N = W * H
  const ov = OVERRIDES.floors[String(floor)] ?? {}
  const roi = { ...OVERRIDES.roi, ...(ov.roi ?? {}) }

  const cls = classify(data, W, H, roi)
  for (const r of ov.erase ?? []) fillRect(cls, W, r, 0)

  let dark = despeckle(maskOf(cls, 1), W, H, 25)
  // Thick strokes: survive a 5 x 5 opening. Walls are drawn with these.
  const thick = dilate(erode(dark, W, H, 2), W, H, 2)
  for (let i = 0; i < N; i++) thick[i] = thick[i] && dark[i] ? 1 : 0

  /* ── White regions and how narrow they are ── */
  // Where the purple "klasa" outline was drawn instead of the wall's inner
  // line, it closes the wall body. Only there: purple running a few pixels
  // inside a black line would otherwise cut thin slivers off every room.
  const purple = maskOf(cls, 2 + COLOUR_KINDS.indexOf('klasa'))
  const nearInk = dilate(dark, W, H, 8)
  const barrier = Uint8Array.from(dark)
  for (let i = 0; i < N; i++) if (purple[i] && !nearInk[i]) barrier[i] = 1
  const free = new Uint8Array(N)
  for (let y = roi.y0; y < roi.y1; y++) for (let x = roi.x0; x < roi.x1; x++) { const i = y * W + x; free[i] = barrier[i] ? 0 : 1 }
  const fc = components(free, W, H, 4)
  const dt = chamfer(barrier, W, H)
  const maxR = new Float64Array(fc.count + 1)
  const thickTouch = new Int32Array(fc.count + 1)
  const thinTouch = new Int32Array(fc.count + 1)
  const inked = new Int32Array(fc.count + 1)
  for (let i = 0; i < N; i++) {
    const l = fc.labels[i]
    if (!l) continue
    // Hatch colours only: the purple outline also runs inside wall bodies.
    if (cls[i] >= 3) inked[l]++
    if (dt[i] / 3 > maxR[l]) maxR[l] = dt[i] / 3
    const x = i % W
    for (const j of [i - 1, i + 1, i - W, i + W]) {
      if (j < 0 || j >= N || (j === i - 1 && x === 0) || (j === i + 1 && x === W - 1)) continue
      if (barrier[j]) { if (thick[j] || !dark[j]) thickTouch[l]++; else thinTouch[l]++ }
    }
  }
  const touchesRoi = (l) => fc.x0[l] <= roi.x0 || fc.y0[l] <= roi.y0 || fc.x1[l] >= roi.x1 - 1 || fc.y1[l] >= roi.y1 - 1

  const forcedStairs = ov.stairs ?? []
  const keepOut = ov.notWall ?? []
  const forceWall = ov.forceWall ?? []

  /** Per region: 0 space, 1 wall body, 2 window pane, 3 door swing, 4 stair strip. */
  const kind = new Uint8Array(fc.count + 1)
  const candidate = new Uint8Array(N)
  for (let l = 1; l <= fc.count; l++) {
    if (touchesRoi(l) || maxR[l] > WALL_MAX_R) continue
    const cx = (fc.x0[l] + fc.x1[l]) / 2
    const cy = (fc.y0[l] + fc.y1[l]) / 2
    if (keepOut.some((r) => inRect(cx, cy, r))) continue
    if (forcedStairs.some((r) => inRect(cx, cy, r))) { kind[l] = 4; continue }
    if (forceWall.some((r) => inRect(cx, cy, r))) { kind[l] = 1; continue }
    // A wall body is plain paper inside. A narrow region carrying a colour
    // marking is a small room, such as a WC stall.
    if (inked[l] > 0.05 * fc.area[l]) continue
    const touch = thickTouch[l] + thinTouch[l]
    const thinFrac = touch ? thinTouch[l] / touch : 0
    const compact = fc.area[l] / Math.max(1, maxR[l] * maxR[l])
    const bw = fc.x1[l] - fc.x0[l] + 1
    const bh = fc.y1[l] - fc.y0[l] + 1
    const aspect = Math.max(bw, bh) / Math.min(bw, bh)
    if (thinFrac > 0.6 && compact < DOOR_COMPACTNESS && maxR[l] >= DOOR_MIN_R && aspect <= 2.8) kind[l] = 3
    else if (thinFrac > 0.45) kind[l] = aspect > THIN_WALL_ASPECT && Math.max(bw, bh) >= 70 ? 1 : 2
    else kind[l] = 1
    if (process.env.FP_DEBUG_DOORS && thinFrac > 0.5 && compact < 16) console.log('cand', fc.x0[l], fc.y0[l], fc.x1[l], fc.y1[l], 'r', maxR[l].toFixed(1), 'area', fc.area[l], 'compact', compact.toFixed(1), 'thin', thinFrac.toFixed(2), '->', kind[l])
  }
  // Stair flights: stacks of thin-bounded strips, too deep to be a window.
  for (let i = 0; i < N; i++) { const l = fc.labels[i]; if (l && kind[l] === 2) candidate[i] = 1 }
  const bridged = dilate(candidate, W, H, 3)
  const sc = components(bridged, W, H, 8)
  // Treads run one way. Count each stack's vertical and horizontal strips so
  // a square window pane that happens to touch a flight stays a window.
  const orient = (l) => {
    const bw = fc.x1[l] - fc.x0[l] + 1
    const bh = fc.y1[l] - fc.y0[l] + 1
    return bh >= 2 * bw ? 'v' : bw >= 2 * bh ? 'h' : null
  }
  const votes = new Map()
  for (let l = 1; l <= fc.count; l++) {
    if (kind[l] !== 2) continue
    const o = orient(l)
    if (!o) continue
    const s = sc.labels[fc.first[l]]
    const v = votes.get(s) ?? { v: 0, h: 0 }
    v[o]++
    votes.set(s, v)
  }
  for (let l = 1; l <= fc.count; l++) {
    if (kind[l] !== 2) continue
    const s = sc.labels[fc.first[l]]
    const w = sc.x1[s] - sc.x0[s]
    const h = sc.y1[s] - sc.y0[s]
    const v = votes.get(s) ?? { v: 0, h: 0 }
    const major = v.v >= v.h ? 'v' : 'h'
    if (Math.min(w, h) >= STAIR_MIN_SPAN && Math.max(v.v, v.h) >= STAIR_MIN_STRIPS && orient(l) === major) kind[l] = 4
  }

  /* ── Walls ── */
  const body = new Uint8Array(N)
  // Hand-placed fills for wall bodies the topology cannot see, such as a
  // curved double wall whose ends never close: flood the white strip from a
  // seed point, but never past the given box.
  for (const f of ov.fillWall ?? []) {
    const box = f.within
    const start = f.at[1] * W + f.at[0]
    if (barrier[start]) continue
    const stack = [start]
    body[start] = 1
    while (stack.length) {
      const i = stack.pop()
      const x = i % W
      const y = (i - x) / W
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (!inRect(nx, ny, box)) continue
        const j = ny * W + nx
        if (body[j] || barrier[j]) continue
        body[j] = 1
        stack.push(j)
      }
    }
  }
  const panes = new Uint8Array(N)
  const stairStrips = new Uint8Array(N)
  for (let i = 0; i < N; i++) {
    const l = fc.labels[i]
    if (!l) continue
    if (kind[l] === 1) body[i] = 1
    else if (kind[l] === 2) panes[i] = 1
    else if (kind[l] === 4) stairStrips[i] = 1
  }
  const mass = or(body, panes)
  // The outlines around a wall body belong to it; a door swing touching the
  // jamb contributes at most a stub this long.
  const near = dilate(mass, W, H, 7)
  const walls = new Uint8Array(N)
  for (let i = 0; i < N; i++) walls[i] = mass[i] || (barrier[i] && near[i]) ? 1 : 0
  // Single-stroke walls: a long thick stroke that encloses nothing.
  const lone = components(and(thick, not(near)), W, H, 8)
  for (let i = 0; i < N; i++) {
    const l = lone.labels[i]
    if (!l) continue
    const span = Math.max(lone.x1[l] - lone.x0[l], lone.y1[l] - lone.y0[l])
    if (span >= 36 && lone.area[l] >= 150) walls[i] = 1
  }
  // Partitions and curved walls drawn as one stroke: whatever ink is left
  // once the walls, stairs and door swings are accounted for, if it is long.
  // A door leaf and its swing stay well under this; so do window ticks.
  const swing = new Uint8Array(N)
  for (let i = 0; i < N; i++) { const l = fc.labels[i]; if (l && kind[l] === 3) swing[i] = 1 }
  const swingZone = dilate(swing, W, H, 6)
  const stairGuess = dilate(stairStrips, W, H, 6)
  for (const r of forcedStairs) fillRect(stairGuess, W, r, 1)
  const leftover = new Uint8Array(N)
  for (let i = 0; i < N; i++) leftover[i] = dark[i] && !walls[i] && !swingZone[i] && !stairGuess[i] ? 1 : 0
  const strokes = components(leftover, W, H, 8)
  const strokeWalls = new Uint8Array(N)
  for (let i = 0; i < N; i++) {
    const l = strokes.labels[i]
    if (!l) continue
    const span = Math.max(strokes.x1[l] - strokes.x0[l], strokes.y1[l] - strokes.y0[l])
    if (span >= LONG_STROKE) strokeWalls[i] = 1
  }
  const strokeWide = and(dilate(strokeWalls, W, H, 1), or(dark, dilate(strokeWalls, W, H, 1)))
  for (let i = 0; i < N; i++) if (strokeWide[i]) walls[i] = 1
  for (const r of ov.addWall ?? []) fillRect(walls, W, r, 1)
  for (const r of ov.cutWall ?? []) fillRect(walls, W, r, 0)
  for (const r of ov.addWindow ?? []) { fillRect(walls, W, r, 1); fillRect(panes, W, { x: r.x + 4, y: r.y + 4, w: r.w - 8, h: r.h - 8 }, 1) }
  const wallsClean = despeckle(walls, W, H, 40)
  // Window panes stay a separate shape so the map can tint them.
  const windows = and(dilate(panes, W, H, 1), wallsClean)

  /* ── Stairs ── */
  const stairZone = dilate(stairStrips, W, H, 4)
  for (const r of forcedStairs) fillRect(stairZone, W, r, 1)
  const stairArea = fillHoles(and(or(stairZone, and(dark, stairZone)), not(wallsClean)), W, H)
  const stairInk = and(and(dark, stairArea), not(wallsClean))

  /* ── Doors and other thin detail ── */
  const detail = despeckle(and(and(dark, not(wallsClean)), not(stairArea)), W, H, 30)

  /* ── Spaces: close the doorways, label what is left, grow it back ── */
  // The building's footprint: the walls closed over every gap an entrance or
  // a missing stroke could leave, with the inside filled. A space only counts
  // inside it, so one leaky door cannot turn a whole wing into "outside".
  const footprint = erode(fillHoles(dilate(wallsClean, W, H, FOOTPRINT_CLOSE), W, H), W, H, FOOTPRINT_CLOSE, 0)
  for (const r of ov.outside ?? []) fillRect(footprint, W, r, 0)
  const closed = dilate(wallsClean, W, H, DOOR_HALF_WIDTH)
  const seeds = new Uint8Array(N)
  for (let y = roi.y0; y < roi.y1; y++) for (let x = roi.x0; x < roi.x1; x++) { const i = y * W + x; if (!closed[i] && footprint[i]) seeds[i] = 1 }
  const seedCC = components(seeds, W, H, 4)
  const room = new Int32Array(N)
  for (let i = 0; i < N; i++) room[i] = seedCC.labels[i]
  // The colour key, solid: every hatched or outlined area as one mask per kind.
  const kindMasks = colourAreas(cls, W, H)
  // Carves: rooms the doorway closing cannot separate (a hatched room open to
  // the corridor along a whole side, a classroom behind a wide gap). Each one
  // becomes a seed of its own, so the growth below splits the floor at the
  // carve's edge and still takes the carved room out to its walls.
  let labelCount = seedCC.count
  const forcedKind = new Map()
  // Where each carve may still grow: out to the walls round its colour, and
  // no further, so it never claims the strip of corridor beside it.
  const carveReach = new Int32Array(N)
  for (const c of ov.carve ?? []) {
    const region = carveRegion(c, kindMasks, W, H)
    let floorPart = new Uint8Array(N)
    for (let i = 0; i < N; i++) {
      if (!region[i] || wallsClean[i] || !footprint[i]) continue
      const x = i % W
      const y = (i - x) / W
      if (x >= roi.x0 && y >= roi.y0 && x < roi.x1 && y < roi.y1) floorPart[i] = 1
    }
    if (c.at) {
      // Only the piece of floor the point is in: a hatch the closing joined
      // across a wall would otherwise take the room next door with it.
      const cc = components(floorPart, W, H, 4)
      const at = cc.labels[c.at[1] * W + c.at[0]]
      if (!at) throw new Error(`P${floor}: carve at ${c.at} is not on the floor`)
      floorPart = new Uint8Array(N)
      for (let i = 0; i < N; i++) if (cc.labels[i] === at) floorPart[i] = 1
    }
    const l = ++labelCount
    forcedKind.set(l, c.kind)
    let n = 0
    for (let i = 0; i < N; i++) if (floorPart[i]) { room[i] = l; n++ }
    if (!n) throw new Error(`P${floor}: carve ${JSON.stringify(c)} covers no floor`)
    const reach = dilate(floorPart, W, H, c.grow ?? CARVE_GROW)
    for (let i = 0; i < N; i++) if (reach[i] && !floorPart[i]) carveReach[i] = l
  }
  const outside = new Uint8Array(labelCount + 1)
  const queue = new Int32Array(N)
  let qh = 0, qt = 0
  for (let i = 0; i < N; i++) if (room[i]) queue[qt++] = i
  // Breadth-first growth through open floor: each doorway splits between the
  // two spaces it joins. Stair ink and door swings are floor, not walls.
  while (qh < qt) {
    const i = queue[qh++]
    const x = i % W
    const l = room[i]
    const nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]
    for (const j of nb) {
      if (j < 0 || j >= N || room[j] || wallsClean[j]) continue
      const jx = j % W
      const jy = (j - jx) / W
      if (jx < roi.x0 || jy < roi.y0 || jx >= roi.x1 || jy >= roi.y1 || !footprint[j]) continue
      if (forcedKind.has(l) && carveReach[j] !== l) continue
      room[j] = l
      queue[qt++] = j
    }
  }

  // Category coverage per space.
  const rooms = []
  const roomArea = new Int32Array(labelCount + 1)
  const cover = COLOUR_KINDS.map(() => new Int32Array(labelCount + 1))
  for (let i = 0; i < N; i++) {
    const l = room[i]
    if (!l) continue
    roomArea[l]++
    for (let k = 0; k < COLOUR_KINDS.length; k++) if (kindMasks[k][i]) cover[k][l]++
  }
  const roomMaskAll = new Uint8Array(N)
  for (let l = 1; l <= labelCount; l++) {
    if (outside[l] || roomArea[l] < MIN_ROOM_AREA) continue
    const m = new Uint8Array(N)
    let sx = 0, sy = 0, n = 0
    for (let i = 0; i < N; i++) if (room[i] === l) { m[i] = 1; roomMaskAll[i] = 1; const x = i % W; sx += x; sy += (i - x) / W; n++ }
    const pieces = pieceRings(m, W, H, EPS_ROOM, MIN_ROOM_AREA / 4)
    if (!pieces.length) continue
    pieces.sort((a, b) => b.area - a.area)
    let best = null
    let bestShare = 0
    for (const k of SPACE_COLOUR_KINDS) {
      const share = cover[COLOUR_KINDS.indexOf(k)][l] / roomArea[l]
      if (share > bestShare) { bestShare = share; best = k }
    }
    // Label anchor: the floor pixel farthest from this space's edge.
    const edge = not(erode(m, W, H, 1))
    const d = chamfer(edge, W, H)
    let ai = -1, av = -1
    for (let i = 0; i < N; i++) if (m[i] && d[i] > av) { av = d[i]; ai = i }
    const ax = ai % W
    const ay = (ai - ax) / W
    rooms.push({
      ring: pieces[0].ring,
      area: roomArea[l],
      bbox: pieces[0].bbox,
      centroid: [Math.round(sx / n), Math.round(sy / n)],
      anchor: [ax, ay],
      inner: Math.round(av / 3),
      kind: forcedKind.get(l) ?? (bestShare >= 0.3 ? best : null),
    })
  }
  // Spaces with no colour: corridors (long, or the biggest) and plain rooms.
  const stairCover = (r) => {
    let c = 0, n = 0
    const [x0, y0, x1, y1] = r.bbox
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
      const i = y * W + x
      if (room[i] && pointInRing([x + 0.5, y + 0.5], r.ring)) { n++; if (stairArea[i]) c++ }
    }
    return n ? c / n : 0
  }
  for (const r of rooms) {
    if (r.kind) continue
    const [x0, y0, x1, y1] = r.bbox
    const long = Math.max(x1 - x0, y1 - y0) / Math.max(1, r.inner * 2)
    if (stairCover(r) > 0.3) r.kind = 'klatka'
    else if (long > 6 || r.area > 60000) r.kind = 'korytarz'
    else r.kind = 'pomieszczenie'
  }
  rooms.sort((a, b) => a.centroid[1] - b.centroid[1] || a.centroid[0] - b.centroid[0])
  const names = ov.rooms ?? {}
  rooms.forEach((r, idx) => {
    r.id = `p${floor}-r${String(idx + 1).padStart(2, '0')}`
    const named = Object.entries(names).find(([, v]) => v.at && pointInRing(v.at, r.ring))
    if (named) {
      r.name = named[1].name ?? KIND_LABEL[named[1].kind ?? r.kind]
      if (named[1].kind) r.kind = named[1].kind
      r.named = Boolean(named[1].name)
    } else {
      r.name = KIND_LABEL[r.kind]
      r.named = false
    }
  })

  /* ── Fixtures: exits and lockers, which sit inside a space ── */
  const exitPieces = pieceRings(kindMasks[COLOUR_KINDS.indexOf('wyjscie')], W, H, EPS_ROOM, 300)
  const lockerPieces = pieceRings(and(kindMasks[COLOUR_KINDS.indexOf('szafki')], not(wallsClean)), W, H, EPS_DETAIL, 60)

  /* ── Building bounds: walls plus a margin ── */
  let bx0 = W, by0 = H, bx1 = 0, by1 = 0
  for (let i = 0; i < N; i++) if (wallsClean[i]) { const x = i % W, y = (i - x) / W; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y }

  const svg = renderSvg({
    floor,
    W, H,
    wallRings: maskRings(wallsClean, W, H, EPS_WALL, 20),
    windowRings: maskRings(windows, W, H, EPS_DETAIL, 12),
    doorRings: maskRings(detail, W, H, EPS_DETAIL, 12),
    stairArea: pieceRings(stairArea, W, H, EPS_ROOM, 200),
    stairInkRings: maskRings(stairInk, W, H, EPS_DETAIL, 8),
    rooms,
    exits: exitPieces,
    lockers: lockerPieces,
    bounds: [bx0, by0, bx1 + 1, by1 + 1],
    labels: ov.labels ?? [],
  })
  const outDir = join(ROOT, 'public/maps/svg')
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, `gg_floor_${floor}.svg`), svg)

  if (debugDir) {
    mkdirSync(debugDir, { recursive: true })
    const img = new Uint8Array(N * 4)
    const palette = [[255, 255, 255], [20, 17, 24], [255, 80, 80], [70, 160, 255], [255, 170, 0], [120, 220, 120]]
    for (let i = 0; i < N; i++) {
      const p = i * 4
      let c = palette[0]
      if (roomMaskAll[i]) c = [230, 240, 230]
      if (stairArea[i]) c = [255, 210, 120]
      if (detail[i]) c = [70, 160, 255]
      if (stairInk[i]) c = [160, 90, 0]
      if (wallsClean[i]) c = windows[i] ? [0, 190, 200] : palette[1]
      if (dark[i] && !wallsClean[i] && !detail[i] && !stairInk[i]) c = [255, 0, 255]
      img[p] = c[0]; img[p + 1] = c[1]; img[p + 2] = c[2]; img[p + 3] = 255
    }
    for (let i = 0; i < N; i++) {
      const l = fc.labels[i]
      if (l && kind[l] === 3) { const p = i * 4; img[p] = 255; img[p + 1] = 120; img[p + 2] = 200 }
    }
    await saveRGBA(join(debugDir, `debug_${floor}.png`), img, W, H)
  }

  return { floor, rooms: rooms.length, bounds: [bx0, by0, bx1 + 1, by1 + 1] }
}

function pointInRing(pt, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/* ── SVG ───────────────────────────────────────────────────────────────── */

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/**
 * Fallback paint for each room kind, so the file reads on its own (an <img>,
 * a file browser, the PNG fallback's replacement). The map component styles
 * every class below from CSS variables, which beat these presentation
 * attributes, so light, dark and high-contrast themes never touch this file.
 */
const ROOM_PAINT = {
  korytarz: { fill: '#f7f3ea' },
  pomieszczenie: { fill: '#fbf8f1' },
  klatka: { fill: '#ece4d4' },
  klasa: { fill: '#f1e7ff', stroke: '#8a3ffc' },
  niedostepne: { fill: 'url(#fp-hatch-niedostepne)' },
  nieistniejace: { fill: 'url(#fp-hatch-nieistniejace)' },
  wc: { fill: 'url(#fp-hatch-wc)' },
}

const HATCHES = [
  ['niedostepne', '#fde9d6', '#f28c38'],
  ['nieistniejace', '#ecebea', '#8f8a85'],
  ['wc', '#ffe1dc', '#ff3b1f'],
  ['wyjscie', '#dcfbe2', '#2fc94f'],
]

function renderSvg(f) {
  const paths = (rings) => rings.map(ringPath).join('')
  const lines = []
  lines.push('<?xml version="1.0" encoding="UTF-8"?>')
  lines.push(`<!-- Gorka Guesser floor plan P${f.floor}. Generated by scripts/maps/trace-floors.mjs from scripts/maps/drawings/gg_floor_${f.floor}.png. Edit scripts/maps/overrides.json and re-run rather than editing this file. Same 2000 x 2000 space as the PNG, so coordinates never move. -->`)
  lines.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2000 2000" width="2000" height="2000" data-floor="${f.floor}" data-bounds="${f.bounds.join(' ')}">`)
  lines.push('<defs>')
  for (const [k, bg, ink] of HATCHES) {
    lines.push(`<pattern id="fp-hatch-${k}" class="fp-hatch fp-hatch--${k}" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect class="fp-hatch-bg" width="22" height="22" fill="${bg}"/><rect class="fp-hatch-ink" width="5" height="22" fill="${ink}"/></pattern>`)
  }
  lines.push('</defs>')
  lines.push('<g id="rooms">')
  for (const r of f.rooms) {
    const named = r.named ? ' data-named="1"' : ''
    const paint = ROOM_PAINT[r.kind] ?? ROOM_PAINT.pomieszczenie
    const stroke = paint.stroke ? ` stroke="${paint.stroke}" stroke-width="10" stroke-linejoin="round"` : ''
    lines.push(`<polygon id="${r.id}" class="fp-room fp-room--${r.kind}" data-kind="${r.kind}" data-name="${esc(r.name)}"${named} data-anchor="${r.anchor.join(' ')}" fill="${paint.fill}"${stroke} points="${r.ring.map(([x, y]) => `${x},${y}`).join(' ')}"/>`)
  }
  lines.push('</g>')
  lines.push('<g id="fixtures">')
  f.exits.forEach((e, i) => lines.push(`<path id="p${f.floor}-exit${i + 1}" class="fp-exit" data-kind="wyjscie" data-name="Wyjście" fill="url(#fp-hatch-wyjscie)" stroke="#2fc94f" stroke-width="4" d="${ringPath(e.ring)}"/>`))
  if (f.lockers.length) lines.push(`<path class="fp-lockers" data-kind="szafki" data-name="Szafki" fill="#cfe3ff" stroke="#1f7cff" stroke-width="3" d="${f.lockers.map((l) => ringPath(l.ring)).join('')}"/>`)
  lines.push('</g>')
  lines.push('<g id="stairs">')
  if (f.stairArea.length) lines.push(`<path class="fp-stairs" fill="#e4dccb" d="${f.stairArea.map((st) => ringPath(st.ring)).join('')}"/>`)
  if (f.stairInkRings.length) lines.push(`<path class="fp-stairs-ink" fill="#5c5448" fill-rule="evenodd" d="${paths(f.stairInkRings)}"/>`)
  lines.push('</g>')
  lines.push('<g id="doors">')
  if (f.doorRings.length) lines.push(`<path class="fp-door" fill="#5c5448" fill-rule="evenodd" d="${paths(f.doorRings)}"/>`)
  lines.push('</g>')
  lines.push('<g id="walls">')
  lines.push(`<path class="fp-wall" fill="#141118" fill-rule="evenodd" d="${paths(f.wallRings)}"/>`)
  if (f.windowRings.length) lines.push(`<path class="fp-window" fill="#9fdfff" fill-rule="evenodd" d="${paths(f.windowRings)}"/>`)
  lines.push('</g>')
  lines.push('<g id="labels" font-family="sans-serif" font-size="26" font-weight="700" text-anchor="middle" fill="#141118">')
  for (const r of f.rooms) {
    if (!r.named && !['wc', 'klatka'].includes(r.kind)) continue
    lines.push(`<text class="fp-label" data-room="${r.id}" x="${r.anchor[0]}" y="${r.anchor[1] + 9}">${esc(r.name)}</text>`)
  }
  for (const l of f.labels) lines.push(`<text class="fp-label" x="${l.at[0]}" y="${l.at[1]}">${esc(l.text)}</text>`)
  lines.push('</g>')
  lines.push('</svg>')
  return lines.join('\n') + '\n'
}

/* ── CLI ───────────────────────────────────────────────────────────────── */

const args = process.argv.slice(2)
const debugAt = args.indexOf('--debug')
const debugDir = debugAt >= 0 ? args[debugAt + 1] : null
const floors = args.filter((a, i) => /^[1-5]$/.test(a) && !(debugAt >= 0 && i === debugAt + 1)).map(Number)
for (const f of floors.length ? floors : [1, 2, 3, 4, 5]) {
  const t = Date.now()
  const res = await traceFloor(f, debugDir)
  console.log(`P${f}: ${res.rooms} rooms, bounds ${res.bounds.join(',')} (${Date.now() - t} ms)`)
}
