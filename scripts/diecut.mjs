#!/usr/bin/env node
/**
 * die-cut — turn a white-backdrop render into a transparent PNG sticker.
 *
 *   node scripts/diecut.mjs --manifest scripts/newart.manifest.json
 *   node scripts/diecut.mjs --in raw/foo.jpeg --out public/gg/assets/foo.png
 *   node scripts/diecut.mjs --audit public/gg/assets
 *
 * Why this exists: the art pipeline generates icons on a white background so
 * they are easy to key out later. Doing that correctly is fiddlier than it
 * looks, and two obvious approaches both fail SILENTLY — they produce a file
 * that still reports `hasAlpha: true` while being a solid white box:
 *
 *   1. `composite({ blend: 'dest-in' })` with a greyscale mask. `dest-in` reads
 *      the mask's ALPHA, and a grey PNG is fully opaque, so nothing is cut.
 *   2. `png({ palette: true })` as a final compression step. libimagequant
 *      drops the alpha channel and undoes the whole thing.
 *
 * So: the mask is written straight into the RGBA buffer and encoded from raw,
 * and the feather is a hand-rolled box blur (round-tripping a one-channel
 * buffer through sharp loses the stride and shreds the image into stripes).
 *
 * Always verify by counting transparent pixels, never by trusting `hasAlpha`.
 */

import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

/**
 * Sample the backdrop from the four corners instead of assuming pure white.
 *
 * Not every "white background" render is actually white — several of these come
 * back on cream (249,249,241), which a fixed `>241` test misses by one channel
 * and leaves the whole image opaque. Keying off the real corner colour makes
 * the cut work on white, cream, or any other flat backdrop.
 */
function sampleBg(data, w, h) {
  // Median over the WHOLE border ring, not four corners: on some renders the
  // subject or a vignette reaches a corner, and a four-sample median then keys
  // on the artwork instead of the backdrop and cuts nothing.
  const idx = []
  for (let x = 0; x < w; x++) idx.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) idx.push(y * w, y * w + w - 1)
  return [0, 1, 2].map((c) => {
    const vals = idx.map((i) => data[i * 4 + c]).sort((a, b) => a - b)
    return vals[vals.length >> 1]
  })
}

function makeIsBg(data, bg, tol) {
  return (i) => {
    const o = i * 4
    return (
      Math.abs(data[o] - bg[0]) <= tol &&
      Math.abs(data[o + 1] - bg[1]) <= tol &&
      Math.abs(data[o + 2] - bg[2]) <= tol
    )
  }
}

/** Flood-fill the backdrop inward from the border. */
function borderMask(data, w, h, tol, bg) {
  const isBg = makeIsBg(data, bg, tol)
  const keep = new Uint8Array(w * h).fill(255)
  const seen = new Uint8Array(w * h)
  const stack = []
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1)
  while (stack.length) {
    const i = stack.pop()
    if (seen[i]) continue
    seen[i] = 1
    if (!isBg(i)) continue
    keep[i] = 0
    const x = i % w, y = (i / w) | 0
    if (x > 0) stack.push(i - 1)
    if (x < w - 1) stack.push(i + 1)
    if (y > 0) stack.push(i - w)
    if (y < h - 1) stack.push(i + w)
  }
  return keep
}

/**
 * Clear white regions the border fill could not reach — the hole inside an
 * avatar frame, the gaps inside a medal's ribbon loops.
 *
 * OPT-IN per asset: a "blank" sign, an empty progress bar or a bottle has a
 * legitimately white FACE, and clearing it would leave nothing but an outline.
 * `minFrac` is the share of the image a white island must cover before it is
 * treated as a hole rather than a highlight.
 */
function clearHoles(keep, data, w, h, tol, minFrac, bg) {
  const minArea = Math.round(w * h * minFrac)
  const isBg = makeIsBg(data, bg, tol)
  const seen = new Uint8Array(w * h)
  let cleared = 0
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || keep[start] === 0 || !isBg(start)) continue
    const comp = []
    const stack = [start]
    seen[start] = 1
    while (stack.length) {
      const i = stack.pop()
      comp.push(i)
      const x = i % w, y = (i / w) | 0
      const push = (j) => { if (!seen[j] && keep[j] !== 0 && isBg(j)) { seen[j] = 1; stack.push(j) } }
      if (x > 0) push(i - 1)
      if (x < w - 1) push(i + 1)
      if (y > 0) push(i - w)
      if (y < h - 1) push(i + w)
    }
    if (comp.length >= minArea) {
      for (const i of comp) keep[i] = 0
      cleared += comp.length
    }
  }
  return cleared
}

/** Separable box blur — softens the cut so it does not alias on dark surfaces. */
function feather(mask, w, h, r) {
  if (r <= 0) return mask
  const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h), n = r * 2 + 1
  const clamp = (v, hi) => Math.min(hi, Math.max(0, v))
  for (let y = 0; y < h; y++) {
    let sum = 0
    for (let k = -r; k <= r; k++) sum += mask[y * w + clamp(k, w - 1)]
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = sum / n
      sum -= mask[y * w + clamp(x - r, w - 1)]
      sum += mask[y * w + clamp(x + r + 1, w - 1)]
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0
    for (let k = -r; k <= r; k++) sum += tmp[clamp(k, h - 1) * w + x]
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / n
      sum -= tmp[clamp(y - r, h - 1) * w + x]
      sum += tmp[clamp(y + r + 1, h - 1) * w + x]
    }
  }
  return out
}

export async function dieCut(src, dest, opts = {}) {
  const { tol = 14, holes = false, holeMinFrac = 0.008, blur = 2, width = 512 } = opts
  const buf = fs.readFileSync(src)
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const w = info.width, h = info.height
  if (info.channels !== 4) throw new Error(`${src}: expected RGBA, got ${info.channels}ch`)

  const bg = sampleBg(data, w, h)
  const keep = borderMask(data, w, h, tol, bg)
  if (holes) clearHoles(keep, data, w, h, tol, holeMinFrac, bg)
  const mask = feather(keep, w, h, blur)
  for (let i = 0; i < w * h; i++) data[i * 4 + 3] = mask[i]

  // trim() is what kills the fat transparent margin these renders ship with:
  // the subject ends up filling its own box, so a 24px icon is 24px of artwork.
  const out = await sharp(Buffer.from(data), { raw: { width: w, height: h, channels: 4 } })
    .trim({ threshold: 1 })
    .resize({ width, withoutEnlargement: true })
    .png({ compressionLevel: 9, effort: 10 })
    .toBuffer()

  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.writeFileSync(dest, out)

  const meta = await sharp(out).metadata()
  const { data: d2, info: i2 } = await sharp(out).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let clear = 0
  for (let k = 3; k < d2.length; k += 4) if (d2[k] < 16) clear++
  return {
    name: path.basename(dest),
    dims: `${meta.width}x${meta.height}`,
    kb: Math.round(out.length / 1024),
    alpha: meta.hasAlpha === true,
    transparentPct: +(100 * clear / (i2.width * i2.height)).toFixed(1),
    bg: `rgb(${bg.join(',')})`,
  }
}

/**
 * Audit committed art for the two failure modes that make an icon unreadable:
 * a background that was never removed, and a fat transparent margin that
 * shrinks the subject to a speck inside its own box.
 */
export async function audit(dir, { recurse = false, prefix = '' } = {}) {
  const rows = []
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      // Without this the audit is a flat readdir: point it at public/gg and it
      // returns zero rows, which reads exactly like a clean bill of health.
      if (recurse) rows.push(...(await audit(path.join(dir, e.name), { recurse, prefix: prefix + e.name + '/' })))
      continue
    }
    const f = e.name
    if (!/\.png$/i.test(f)) continue
    const p = path.join(dir, f)
    const { data, info } = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const w = info.width, h = info.height
    let minX = w, minY = h, maxX = -1, maxY = -1, clear = 0
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] < 16) { clear++; continue }
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
    const opaque = maxX < 0
    const inkW = opaque ? 0 : maxX - minX + 1
    const inkH = opaque ? 0 : maxY - minY + 1
    rows.push({
      name: prefix + f,
      dims: `${w}x${h}`,
      transparentPct: +(100 * clear / (w * h)).toFixed(1),
      /** How much of the canvas the artwork actually fills. Low = wasted margin. */
      fillPct: opaque ? 100 : +(100 * (inkW * inkH) / (w * h)).toFixed(1),
      marginPct: opaque ? 0 : +(100 * Math.min(minX, minY, w - 1 - maxX, h - 1 - maxY) / Math.min(w, h)).toFixed(1),
    })
  }
  return rows
}

/** Re-trim an already-transparent PNG that carries a wasteful margin. */
export async function retrim(file, { width, square = false } = {}) {
  const buf = fs.readFileSync(file)
  let body = await sharp(buf).trim({ threshold: 1 }).png().toBuffer()
  if (square) {
    // Portraits are displayed through a circular `object-cover` crop. Trimming
    // to a non-square bounding box changes the aspect ratio and object-cover
    // then slices the top off a head, so pad the tight crop back out to 1:1.
    const m = await sharp(body).metadata()
    const side = Math.max(m.width ?? 0, m.height ?? 0)
    body = await sharp({ create: { width: side, height: side, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: body, gravity: 'center' }])
      .png().toBuffer()
  }
  let pipe = sharp(body)
  if (width) pipe = pipe.resize({ width, withoutEnlargement: true })
  const out = await pipe.png({ compressionLevel: 9, effort: 10 }).toBuffer()
  fs.writeFileSync(file, out)
  const m = await sharp(out).metadata()
  return { name: path.basename(file), dims: `${m.width}x${m.height}`, kb: Math.round(out.length / 1024) }
}

/* ── CLI ──────────────────────────────────────────────────────────────────── */

function arg(flag) {
  const i = process.argv.indexOf(flag)
  return i === -1 ? undefined : process.argv[i + 1]
}

// pathToFileURL, not string surgery: on Windows import.meta.url is
// `file:///D:/...` (three slashes) and a hand-built `file://D:/...` never matches.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const auditDir = arg('--audit')
  const manifestPath = arg('--manifest')
  const single = arg('--in')

  if (auditDir) {
    const rows = await audit(auditDir, { recurse: process.argv.includes('--recurse') })
    rows.sort((a, b) => a.fillPct - b.fillPct)
    console.log('name'.padEnd(30) + 'dims'.padEnd(12) + 'transparent'.padEnd(13) + 'fill'.padEnd(8) + 'margin')
    for (const r of rows) {
      console.log(
        r.name.padEnd(30) + r.dims.padEnd(12) +
        `${r.transparentPct}%`.padEnd(13) + `${r.fillPct}%`.padEnd(8) + `${r.marginPct}%`,
      )
    }
  } else if (manifestPath) {
    const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    const results = []
    for (const item of m.items) {
      const src = path.join(m.srcDir, item.src)
      if (!fs.existsSync(src)) { console.log(`MISSING ${item.src}`); continue }
      results.push(await dieCut(src, path.join(m.outDir, item.out), { ...m.defaults, ...item }))
    }
    console.log('name'.padEnd(30) + 'dims'.padEnd(12) + 'size'.padEnd(8) + 'alpha'.padEnd(7) + 'transparent')
    for (const r of results) {
      console.log(r.name.padEnd(30) + r.dims.padEnd(12) + `${r.kb}KB`.padEnd(8) + String(r.alpha).padEnd(7) + `${r.transparentPct}%`)
    }
    const bad = results.filter((r) => !r.alpha || r.transparentPct < 3)
    if (bad.length) {
      console.log(`\n!! ${bad.length} file(s) came out opaque — the cut failed:`)
      bad.forEach((r) => console.log('   ' + r.name))
      process.exitCode = 1
    }
  } else if (process.argv.includes('--retrim')) {
    // Crop the dead transparent margin off already-cut art, so an icon drawn at
    // 16px is 16px of artwork instead of 8px of artwork in an 16px box.
    //
    // NOT safe for everything: frame-*.png are overlays whose padding IS the
    // geometry that rings an avatar, and pin-*.png are anchored by their
    // bounding box (translate(-50%,-100%)), so trimming asymmetric padding
    // shifts where the pin points. Pass those explicitly only after checking.
    const files = process.argv.slice(process.argv.indexOf('--retrim') + 1).filter((a) => !a.startsWith('--'))
    for (const f of files) {
      const before = fs.statSync(f).size
      const r = await retrim(f, { width: Number(arg('--width') ?? 0) || undefined, square: process.argv.includes('--square') })
      console.log(`${r.name.padEnd(24)} ${r.dims.padEnd(12)} ${Math.round(before / 1024)}KB -> ${r.kb}KB`)
    }
  } else if (single) {
    console.log(await dieCut(single, arg('--out'), {
      tol: Number(arg('--tol') ?? 14),
      holes: process.argv.includes('--holes'),
      width: Number(arg('--width') ?? 512),
    }))
  } else {
    console.log('usage: diecut.mjs --manifest <file> | --in <src> --out <dest> [--holes] | --audit <dir> [--recurse] | --retrim <files...> [--square]')
  }
}
