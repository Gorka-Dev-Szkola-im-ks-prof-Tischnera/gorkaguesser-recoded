/**
 * The colour key of the hand-drawn floor-plan PNGs, shared by the trace
 * (trace-floors.mjs) and the kind check (overlay-check.mjs), so both read a
 * pixel the same way.
 *
 *   purple outline  klasa
 *   orange hatch    niedostępne
 *   grey hatch      nieistniejące
 *   red hatch       wc
 *   green hatch     wyjście (a zone inside a space)
 *   blue grid       szafki (a zone inside a space)
 */
import { components, dilate, erode } from './raster.mjs'

export const COLOUR_KINDS = ['klasa', 'niedostepne', 'nieistniejace', 'wc', 'wyjscie', 'szafki']

/** Kinds a whole space takes from its colour. Exits and lockers are zones. */
export const SPACE_COLOUR_KINDS = ['klasa', 'wc', 'niedostepne', 'nieistniejace']

/** Pixel class of a colour kind in `classify`'s output. */
export const colourClass = (kind) => COLOUR_KINDS.indexOf(kind) + 2

export function hueOf(r, g, b) {
  const mx = Math.max(r, g, b)
  const mn = Math.min(r, g, b)
  const d = mx - mn
  if (d === 0) return 0
  let h
  if (mx === r) h = ((g - b) / d) % 6
  else if (mx === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  h *= 60
  return h < 0 ? h + 360 : h
}

/** 0 = nothing, 1 = dark ink, 2.. = a colour marking (index into COLOUR_KINDS + 2). */
export function classify(data, W, H, roi) {
  const cls = new Uint8Array(W * H)
  for (let y = roi.y0; y < roi.y1; y++) {
    for (let x = roi.x0; x < roi.x1; x++) {
      const i = y * W + x
      const p = i * 4
      const r = data[p], g = data[p + 1], b = data[p + 2], a = data[p + 3]
      if (a < 128) continue
      const mx = Math.max(r, g, b)
      const mn = Math.min(r, g, b)
      const sat = mx - mn
      if (mx < 110 && sat < 60) { cls[i] = 1; continue }
      if (sat >= 70) {
        const h = hueOf(r, g, b)
        let k = -1
        if (h >= 255 && h <= 300) k = 0 // purple: klasa
        else if (h >= 15 && h < 45 && g > 90) k = 1 // orange hatch: niedostępne
        else if (h < 15 || h >= 345) k = 3 // red hatch: wc
        else if (h >= 90 && h <= 160) k = 4 // green hatch: wyjście
        else if (h >= 195 && h <= 235) k = 5 // blue grid: szafki
        if (k >= 0) cls[i] = k + 2
        continue
      }
      // Grey hatch: mid grey, clearly lighter than ink and darker than paper.
      if (sat < 30 && mx >= 95 && mx <= 175) cls[i] = 2 + 2
    }
  }
  return cls
}

export function maskOf(cls, value) {
  const m = new Uint8Array(cls.length)
  for (let i = 0; i < cls.length; i++) if (cls[i] === value) m[i] = 1
  return m
}

export function not(a) { const m = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) m[i] = a[i] ? 0 : 1; return m }

/** Drops connected pieces smaller than `min` pixels. */
export function despeckle(mask, W, H, min, conn = 8) {
  const cc = components(mask, W, H, conn)
  const out = new Uint8Array(mask.length)
  for (let i = 0; i < mask.length; i++) { const l = cc.labels[i]; if (l && cc.area[l] >= min) out[i] = 1 }
  return out
}

/** Fills the holes of a mask: background pieces that do not touch the edge. */
export function fillHoles(mask, W, H) {
  const bg = not(mask)
  const cc = components(bg, W, H, 4)
  const out = Uint8Array.from(mask)
  for (let i = 0; i < mask.length; i++) {
    const l = cc.labels[i]
    if (!l) continue
    if (cc.x0[l] > 0 && cc.y0[l] > 0 && cc.x1[l] < W - 1 && cc.y1[l] < H - 1) out[i] = 1
  }
  return out
}

/**
 * The area each colour marks, one mask per COLOUR_KINDS entry: the strokes
 * closed and filled, so a hatched room reads as solid. Closings, not
 * dilations: a hatch or an outline is filled in, but never spills into the
 * strip next door and claims it.
 */
export function colourAreas(cls, W, H) {
  return COLOUR_KINDS.map((k) => {
    let m = maskOf(cls, colourClass(k))
    m = despeckle(m, W, H, 12)
    if (k === 'klasa') return fillHoles(erode(dilate(m, W, H, 4), W, H, 4), W, H)
    if (k === 'szafki') return fillHoles(erode(dilate(m, W, H, 6), W, H, 6), W, H)
    return fillHoles(erode(dilate(m, W, H, 12), W, H, 12), W, H)
  })
}
