/**
 * Small raster toolkit for tracing the floor-plan PNGs.
 *
 * Everything works on flat typed arrays in the 2000 x 2000 plan space, one
 * byte or one int per pixel, so a full pass over a floor is a few million
 * cheap operations and the whole trace runs in seconds without scipy or
 * OpenCV. Only `sharp` (already a dependency) is needed, for reading and
 * writing PNGs.
 */
import sharp from 'sharp'

/** Reads a PNG as straight RGBA bytes. */
export async function loadRGBA(path) {
  const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { data, W: info.width, H: info.height }
}

/** Writes an RGBA byte buffer as a PNG (debug output). */
export async function saveRGBA(path, rgba, W, H) {
  await sharp(Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength), { raw: { width: W, height: H, channels: 4 } })
    .png()
    .toFile(path)
}

/**
 * Connected components of a 0/1 mask.
 *
 * Two-pass labelling with union-find. `conn` is 4 or 8. Returns per-pixel
 * labels (0 = not in the mask, components numbered from 1) plus per-component
 * area, bounding box and the first pixel met in scan order, which is the
 * top-left-most pixel and therefore a safe place to start a contour trace.
 */
export function components(mask, W, H, conn = 8) {
  const labels = new Int32Array(W * H)
  const parent = [0]
  const find = (a) => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]]
      a = parent[a]
    }
    return a
  }
  const union = (a, b) => {
    a = find(a)
    b = find(b)
    if (a !== b) parent[Math.max(a, b)] = Math.min(a, b)
  }
  let next = 1
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      if (!mask[i]) continue
      let l = 0
      const nb = []
      if (x > 0 && labels[i - 1]) nb.push(labels[i - 1])
      if (y > 0 && labels[i - W]) nb.push(labels[i - W])
      if (conn === 8 && y > 0) {
        if (x > 0 && labels[i - W - 1]) nb.push(labels[i - W - 1])
        if (x < W - 1 && labels[i - W + 1]) nb.push(labels[i - W + 1])
      }
      if (nb.length === 0) {
        l = next++
        parent.push(l)
      } else {
        l = nb[0]
        for (let k = 1; k < nb.length; k++) union(l, nb[k])
      }
      labels[i] = l
    }
  }
  // Compact the labels.
  const remap = new Int32Array(next)
  let count = 0
  for (let l = 1; l < next; l++) {
    const r = find(l)
    if (r === l) remap[l] = ++count
  }
  for (let l = 1; l < next; l++) remap[l] = remap[find(l)]
  const area = new Int32Array(count + 1)
  const x0 = new Int32Array(count + 1).fill(W)
  const y0 = new Int32Array(count + 1).fill(H)
  const x1 = new Int32Array(count + 1).fill(-1)
  const y1 = new Int32Array(count + 1).fill(-1)
  const first = new Int32Array(count + 1).fill(-1)
  for (let i = 0; i < W * H; i++) {
    if (!labels[i]) continue
    const l = remap[labels[i]]
    labels[i] = l
    area[l]++
    const x = i % W
    const y = (i - x) / W
    if (x < x0[l]) x0[l] = x
    if (x > x1[l]) x1[l] = x
    if (y < y0[l]) y0[l] = y
    if (y > y1[l]) y1[l] = y
    if (first[l] < 0) first[l] = i
  }
  return { labels, count, area, x0, y0, x1, y1, first }
}

/**
 * Chamfer (3-4) distance from every pixel to the nearest seed pixel, in
 * thirds of a pixel. Good to a few percent of the Euclidean distance, which is
 * all a "how wide is this strip" test needs.
 */
export function chamfer(seed, W, H) {
  const INF = 1 << 30
  const d = new Int32Array(W * H)
  for (let i = 0; i < W * H; i++) d[i] = seed[i] ? 0 : INF
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      let v = d[i]
      if (v === 0) continue
      if (x > 0) v = Math.min(v, d[i - 1] + 3)
      if (y > 0) {
        v = Math.min(v, d[i - W] + 3)
        if (x > 0) v = Math.min(v, d[i - W - 1] + 4)
        if (x < W - 1) v = Math.min(v, d[i - W + 1] + 4)
      }
      d[i] = v
    }
  }
  for (let y = H - 1; y >= 0; y--) {
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x
      let v = d[i]
      if (v === 0) continue
      if (x < W - 1) v = Math.min(v, d[i + 1] + 3)
      if (y < H - 1) {
        v = Math.min(v, d[i + W] + 3)
        if (x < W - 1) v = Math.min(v, d[i + W + 1] + 4)
        if (x > 0) v = Math.min(v, d[i + W - 1] + 4)
      }
      d[i] = v
    }
  }
  return d
}

/** Square dilation by radius r (a (2r+1)^2 box), separable, O(n). */
export function dilate(mask, W, H, r) {
  if (r <= 0) return Uint8Array.from(mask)
  const tmp = new Uint8Array(W * H)
  const out = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) {
    let count = 0
    const row = y * W
    for (let x = 0; x < Math.min(r, W); x++) count += mask[row + x]
    for (let x = 0; x < W; x++) {
      if (x + r < W) count += mask[row + x + r]
      if (x - r - 1 >= 0) count -= mask[row + x - r - 1]
      tmp[row + x] = count > 0 ? 1 : 0
    }
  }
  for (let x = 0; x < W; x++) {
    let count = 0
    for (let y = 0; y < Math.min(r, H); y++) count += tmp[y * W + x]
    for (let y = 0; y < H; y++) {
      if (y + r < H) count += tmp[(y + r) * W + x]
      if (y - r - 1 >= 0) count -= tmp[(y - r - 1) * W + x]
      out[y * W + x] = count > 0 ? 1 : 0
    }
  }
  return out
}

/**
 * Square erosion by radius r. By default pixels outside the image count as
 * set; pass `outside = 0` to count them as unset, which is what a closing
 * that must not stick to the image edge needs.
 */
export function erode(mask, W, H, r, outside = 1) {
  const inv = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) inv[i] = mask[i] ? 0 : 1
  const d = dilate(inv, W, H, r)
  for (let i = 0; i < W * H; i++) d[i] = d[i] ? 0 : 1
  if (!outside) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (x < r || y < r || x >= W - r || y >= H - r) d[y * W + x] = 0
      }
    }
  }
  return d
}

/* ── Contours ──────────────────────────────────────────────────────────── */

// Directions on the pixel-corner lattice: E, S, W, N (y grows downward).
const DX = [1, 0, -1, 0]
const DY = [0, 1, 0, -1]

/**
 * The outer boundary of one labelled component, as a closed polygon of pixel
 * corners (integer coordinates), walking with the region on the right.
 *
 * Crack following rather than Moore tracing: the polygon runs along pixel
 * edges, so it encloses exactly the component's pixels and two neighbouring
 * regions share their boundary exactly. `conn` must match the connectivity
 * the labels were computed with, so a diagonal-only touch is followed (8) or
 * not (4) the same way the labelling joined it.
 */
export function traceOuter(labels, W, H, label, startIndex, conn = 8) {
  const inR = (x, y) => x >= 0 && y >= 0 && x < W && y < H && labels[y * W + x] === label
  const sx = startIndex % W
  const sy = (startIndex - sx) / W
  // The first pixel in scan order has no region above it: its top edge,
  // walked eastward, keeps the region on the right.
  let cx = sx
  let cy = sy
  let d = 0
  const pts = [[cx, cy]]
  const startD = d
  let guard = 0
  const limit = 4 * W * H
  do {
    cx += DX[d]
    cy += DY[d]
    // The two pixels in front of the corner we just reached.
    let al, ar
    switch (d) {
      case 0: al = inR(cx, cy - 1); ar = inR(cx, cy); break
      case 1: al = inR(cx, cy); ar = inR(cx - 1, cy); break
      case 2: al = inR(cx - 1, cy); ar = inR(cx - 1, cy - 1); break
      default: al = inR(cx - 1, cy - 1); ar = inR(cx, cy - 1); break
    }
    let nd
    if (conn === 8) {
      if (al) nd = (d + 3) % 4
      else if (ar) nd = d
      else nd = (d + 1) % 4
    } else {
      if (ar) nd = al ? (d + 3) % 4 : d
      else nd = (d + 1) % 4
    }
    if (nd !== d) pts.push([cx, cy])
    d = nd
    if (++guard > limit) throw new Error('contour trace did not close')
  } while (!(cx === sx && cy === sy && d === startD))
  // The start corner was pushed first and is reached again at the end.
  if (pts.length > 1 && pts[pts.length - 1][0] === pts[0][0] && pts[pts.length - 1][1] === pts[0][1]) pts.pop()
  return pts
}

/* ── Simplification ────────────────────────────────────────────────────── */

function perpDist(p, a, b) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const len2 = dx * dx + dy * dy
  if (len2 === 0) return Math.hypot(p[0] - a[0], p[1] - a[1])
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2))
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))
}

/** Douglas-Peucker on an open polyline, iterative. */
export function simplifyOpen(pts, eps) {
  if (pts.length <= 2) return pts.slice()
  const keep = new Uint8Array(pts.length)
  keep[0] = keep[pts.length - 1] = 1
  const stack = [[0, pts.length - 1]]
  while (stack.length) {
    const [s, e] = stack.pop()
    let best = -1
    let bestD = eps
    for (let i = s + 1; i < e; i++) {
      const dd = perpDist(pts[i], pts[s], pts[e])
      if (dd > bestD) {
        bestD = dd
        best = i
      }
    }
    if (best >= 0) {
      keep[best] = 1
      stack.push([s, best], [best, e])
    }
  }
  return pts.filter((_, i) => keep[i])
}

/**
 * Douglas-Peucker on a closed ring. Split at the vertex farthest from the
 * first one so both halves are long, which keeps the result stable.
 */
export function simplifyRing(pts, eps) {
  if (pts.length <= 4) return pts.slice()
  let far = 0
  let farD = -1
  for (let i = 1; i < pts.length; i++) {
    const dd = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1])
    if (dd > farD) {
      farD = dd
      far = i
    }
  }
  const a = simplifyOpen(pts.slice(0, far + 1), eps)
  const b = simplifyOpen(pts.slice(far).concat([pts[0]]), eps)
  return a.slice(0, -1).concat(b.slice(0, -1))
}

/** Shoelace area, signed (positive = clockwise in screen coordinates). */
export function ringArea(pts) {
  let s = 0
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += (pts[j][0] * pts[i][1]) - (pts[i][0] * pts[j][1])
  return s / 2
}

/** "M x y L ... Z" for one ring. */
export function ringPath(pts) {
  if (!pts.length) return ''
  let s = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 1; i < pts.length; i++) s += `L${pts[i][0]} ${pts[i][1]}`
  return s + 'Z'
}
