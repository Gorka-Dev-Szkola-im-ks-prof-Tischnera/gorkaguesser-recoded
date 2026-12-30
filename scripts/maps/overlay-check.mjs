#!/usr/bin/env node
/**
 * Overlay check: draws each traced SVG on top of the PNG it came from, so you
 * can see at a glance whether the walls line up.
 *
 *   node scripts/maps/overlay-check.mjs <outDir> [floor...] [--crop x,y,w,h] [--scale 0.5]
 *
 * Writes, per floor:
 *   overlay_N.png  the PNG, with the SVG's walls in translucent magenta and
 *                  room outlines in cyan on top. Black left uncovered = a wall
 *                  the trace missed; magenta over white = a wall it invented.
 *   svg_N.png      the SVG on its own, with the file's fallback colours.
 *
 * Also prints the share of PNG wall ink covered by SVG walls, and the share of
 * SVG wall area that lies on or next to PNG ink, as a quick number to watch.
 *
 * Then checks every room's data-kind against the PNG's colour key inside its
 * polygon (scripts/maps/kind-check.mjs) and exits 1 on any disagreement: a
 * hatched room traced as a corridor, a classroom swallowed by the room next
 * door. `--kinds` runs that check alone, without writing images.
 */
import { readFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { checkFloorKinds } from './kind-check.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const OVERRIDES = JSON.parse(readFileSync(join(ROOT, 'scripts/maps/overrides.json'), 'utf8'))
const args = process.argv.slice(2)
const kindsOnly = args.includes('--kinds')
const outDir = kindsOnly ? null : args[0]
if (!outDir && !kindsOnly) {
  console.error('usage: overlay-check.mjs <outDir> [floor...] [--crop x,y,w,h] [--scale s]\n       overlay-check.mjs --kinds [floor...]')
  process.exit(1)
}
const cropAt = args.indexOf('--crop')
const crop = cropAt >= 0 ? args[cropAt + 1].split(',').map(Number) : null
const scaleAt = args.indexOf('--scale')
const scale = scaleAt >= 0 ? Number(args[scaleAt + 1]) : 0.5
const floors = args.slice(kindsOnly ? 0 : 1).filter((a) => /^[1-5]$/.test(a)).map(Number)
const floorList = floors.length ? floors : [1, 2, 3, 4, 5]

for (const floor of kindsOnly ? [] : floorList) {
  mkdirSync(outDir, { recursive: true })
  const svgText = readFileSync(join(ROOT, `public/maps/svg/gg_floor_${floor}.svg`), 'utf8')
  const wallD = [...svgText.matchAll(/class="fp-wall"[^>]* d="([^"]+)"/g)].map((m) => m[1]).join('')
  const roomD = [...svgText.matchAll(/class="fp-room[^"]*"[^>]* points="([^"]+)"/g)]
    .map((m) => `M${m[1].trim().split(/\s+/).join('L')}Z`)
    .join('')
  const overlaySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2000 2000" width="2000" height="2000">
    <path d="${roomD}" fill="none" stroke="#00b8d9" stroke-width="3"/>
    <path d="${wallD}" fill="#ff00aa" fill-opacity="0.55" fill-rule="evenodd"/>
  </svg>`
  const png = join(ROOT, `scripts/maps/drawings/gg_floor_${floor}.png`)
  let base = sharp(png).flatten({ background: '#ffffff' }).composite([{ input: Buffer.from(overlaySvg), top: 0, left: 0 }])
  let solo = sharp(Buffer.from(svgText)).flatten({ background: '#ffffff' })
  const region = crop ? { left: crop[0], top: crop[1], width: crop[2], height: crop[3] } : { left: 0, top: 380, width: 2000, height: 1180 }
  const b1 = await base.png().toBuffer()
  await sharp(b1).extract(region).resize(Math.round(region.width * scale)).toFile(join(outDir, `overlay_${floor}.png`))
  const b2 = await solo.png().toBuffer()
  await sharp(b2).extract(region).resize(Math.round(region.width * scale)).toFile(join(outDir, `svg_${floor}.png`))

  // Coverage numbers.
  const inkRaw = await sharp(png).ensureAlpha().raw().toBuffer()
  const wallsOnly = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2000 2000" width="2000" height="2000"><rect width="2000" height="2000" fill="#000"/><path d="${wallD}" fill="#fff" fill-rule="evenodd"/></svg>`
  const wallRaw = await sharp(Buffer.from(wallsOnly)).removeAlpha().raw().toBuffer()
  let ink = 0, inkCovered = 0, wallPx = 0, wallNearInk = 0
  const W = 2000
  const isInk = (i) => inkRaw[i * 4 + 3] > 128 && Math.max(inkRaw[i * 4], inkRaw[i * 4 + 1], inkRaw[i * 4 + 2]) < 110
  for (let y = 400; y < 1540; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      const wall = wallRaw[i * 3] > 127
      if (wall) {
        wallPx++
        // Within 3 px of ink or inside a wall body (white between two outlines
        // counts as long as ink is within 30 px horizontally or vertically).
        let near = false
        for (let d = -3; d <= 3 && !near; d++) for (let e = -3; e <= 3 && !near; e++) if (isInk((y + d) * W + x + e)) near = true
        if (!near) {
          let l = false, r = false, u = false, dn = false
          for (let k = 1; k <= 30; k++) {
            if (isInk(i - k)) l = true
            if (isInk(i + k)) r = true
            if (isInk(i - k * W)) u = true
            if (isInk(i + k * W)) dn = true
          }
          near = (l && r) || (u && dn)
        }
        if (near) wallNearInk++
      }
    }
  }
  for (let y = 400; y < 1540; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x
    if (!isInk(i)) continue
    ink++
    if (wallRaw[i * 3] > 127) inkCovered++
  }
  console.log(`P${floor}: ${(100 * inkCovered / ink).toFixed(1)}% of PNG ink under SVG walls; ${(100 * wallNearInk / wallPx).toFixed(1)}% of SVG wall area on or between PNG ink`)
}

// ── Room kinds against the PNG's colour key ──
let disagreements = 0
for (const floor of floorList) {
  const roi = { ...OVERRIDES.roi, ...(OVERRIDES.floors[String(floor)]?.roi ?? {}) }
  const { rooms, issues } = await checkFloorKinds(ROOT, floor, roi)
  for (const issue of issues) console.error(`KIND ${issue}`)
  disagreements += issues.length
  console.log(`P${floor}: ${rooms.length} rooms, ${issues.length ? `${issues.length} kind disagreement(s)` : 'every kind matches the PNG'}`)
}
if (disagreements) {
  console.error(`${disagreements} room(s) disagree with the PNG. Add a carve or a rooms kind in scripts/maps/overrides.json, re-run trace-floors.mjs and build-floor-data.mjs.`)
  process.exit(1)
}
