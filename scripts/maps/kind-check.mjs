/**
 * Kind check: does every traced room say what the PNG's colour key says?
 *
 * For each <polygon> in a floor's rooms layer it samples the PNG inside the
 * polygon and compares what it finds with the room's data-kind:
 *
 *   - a hatched kind (niedostepne, nieistniejace, wc) must be mostly covered
 *     by its own hatch;
 *   - a klasa must carry the purple outline along its edge (or be filled by
 *     the closed outline);
 *   - a room holding a sizeable patch of another kind's colour swallowed a
 *     room it should have split off, or is the wrong kind. The issue names a
 *     point inside the patch, ready for a `carve` entry in overrides.json.
 *
 * Used by overlay-check.mjs, which exits non-zero when this finds anything.
 */
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { components, loadRGBA } from './raster.mjs'
import { COLOUR_KINDS, SPACE_COLOUR_KINDS, classify, colourAreas, colourClass } from './colours.mjs'

const HATCHED = ['niedostepne', 'nieistniejace', 'wc']
/** A hatched room must be at least this share its own hatch. */
const OWN_HATCH_MIN = 0.3
/**
 * A patch of another kind's colour this big (px^2, about 2.4 m^2) inside a
 * room is a room the trace swallowed. Correct rooms hold at most a few
 * hundred px^2 of a neighbour's colour, bled in through a doorway.
 */
const FOREIGN_MIN_AREA = 1500
/** A klasa needs purple ink along at least this share of its outline ... */
const KLASA_EDGE_MIN = 0.2
/** ... or the closed outline must fill at least this share of it. */
const KLASA_FILL_MIN = 0.3

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`))
  return m ? m[1] : null
}

/** Even-odd scanline fill of a ring at pixel centres, as a list of pixel indices. */
export function rasterRing(ring, W) {
  let y0 = Infinity, y1 = -Infinity
  for (const [, y] of ring) { y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const out = []
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const cy = y + 0.5
    const xs = []
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]
      const [xj, yj] = ring[j]
      if ((yi > cy) !== (yj > cy)) xs.push(xi + ((cy - yi) * (xj - xi)) / (yj - yi))
    }
    xs.sort((a, b) => a - b)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) out.push(y * W + x)
    }
  }
  return out
}

/** Share of a ring's outline that has purple ink within 14 px. */
function purpleEdgeShare(ring, cls, W, H) {
  const purpleInk = colourClass('klasa')
  let samples = 0, hits = 0
  for (let a = 0; a < ring.length; a++) {
    const [ax, ay] = ring[a]
    const [cx, cy] = ring[(a + 1) % ring.length]
    const len = Math.hypot(cx - ax, cy - ay)
    for (let t = 0; t < len; t += 8) {
      const sx = Math.round(ax + ((cx - ax) * t) / len)
      const sy = Math.round(ay + ((cy - ay) * t) / len)
      samples++
      let hit = false
      for (let dy = -14; dy <= 14 && !hit; dy += 2) for (let dx = -14; dx <= 14 && !hit; dx += 2) {
        const xx = sx + dx, yy = sy + dy
        if (xx >= 0 && yy >= 0 && xx < W && yy < H && cls[yy * W + xx] === purpleInk) hit = true
      }
      if (hit) hits++
    }
  }
  return samples ? hits / samples : 0
}

/**
 * Checks one floor. Returns `{ rooms, issues }`: per-room numbers (for a
 * report) and a list of human-readable disagreements (empty when the SVG
 * matches the PNG).
 */
export async function checkFloorKinds(root, floor, roi) {
  const { data, W, H } = await loadRGBA(join(root, `scripts/maps/drawings/gg_floor_${floor}.png`))
  const svg = readFileSync(join(root, `public/maps/svg/gg_floor_${floor}.svg`), 'utf8')
  const cls = classify(data, W, H, roi)
  const areas = colourAreas(cls, W, H)

  const rooms = []
  const issues = []
  const roomsLayer = svg.match(/<g id="rooms">([\s\S]*?)<\/g>/)?.[1] ?? ''
  for (const [tag] of roomsLayer.matchAll(/<polygon\b[^>]*>/g)) {
    const id = attr(tag, 'id')
    const kind = attr(tag, 'data-kind')
    const ring = attr(tag, 'points').trim().split(/\s+/).map((p) => p.split(',').map(Number))
    const px = rasterRing(ring, W)
    const area = px.length
    if (!area) continue

    const cover = {}
    const patches = []
    // Pixels already in the room's own colour never count against it: a red
    // WC hatch has strokes that read orange here and there.
    const own = SPACE_COLOUR_KINDS.includes(kind) ? areas[COLOUR_KINDS.indexOf(kind)] : null
    for (const k of SPACE_COLOUR_KINDS) {
      const m = areas[COLOUR_KINDS.indexOf(k)]
      let n = 0
      for (const i of px) if (m[i]) n++
      cover[k] = n
      if (k === kind || n < FOREIGN_MIN_AREA) continue
      // Where the foreign colour sits, one entry per connected patch.
      const inside = new Uint8Array(W * H)
      for (const i of px) if (m[i] && !(own && own[i])) inside[i] = 1
      const cc = components(inside, W, H, 8)
      for (let l = 1; l <= cc.count; l++) {
        if (cc.area[l] < FOREIGN_MIN_AREA) continue
        const first = cc.first[l]
        // A point inside the patch: the middle of the bbox if it is in, else
        // the first pixel of the patch.
        const mx = Math.round((cc.x0[l] + cc.x1[l]) / 2)
        const my = Math.round((cc.y0[l] + cc.y1[l]) / 2)
        const at = cc.labels[my * W + mx] === l ? [mx, my] : [first % W, Math.floor(first / W)]
        patches.push({ kind: k, area: cc.area[l], at, box: [cc.x0[l], cc.y0[l], cc.x1[l] + 1, cc.y1[l] + 1] })
      }
    }
    const edgeShare = purpleEdgeShare(ring, cls, W, H)
    rooms.push({ id, kind, area, cover, edgeShare, patches })

    const share = (k) => cover[k] / area
    if (HATCHED.includes(kind) && share(kind) < OWN_HATCH_MIN) {
      issues.push(`P${floor} ${id} is ${kind}, but only ${(100 * share(kind)).toFixed(0)}% of it carries that hatch`)
    }
    if (kind === 'klasa' && edgeShare < KLASA_EDGE_MIN && share('klasa') < KLASA_FILL_MIN) {
      issues.push(`P${floor} ${id} is klasa, but its outline is purple along only ${(100 * edgeShare).toFixed(0)}% of it`)
    }
    for (const p of patches) {
      issues.push(`P${floor} ${id} is ${kind}, but holds a ${p.kind} patch of ${p.area} px^2 at [${p.at}] (box ${p.box.join(',')})`)
    }
  }
  return { rooms, issues }
}
