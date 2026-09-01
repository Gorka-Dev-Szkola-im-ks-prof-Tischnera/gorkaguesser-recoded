/**
 * Give the app icon its transparency back.
 *
 * The source art was exported flattened onto a black card, so `app/icon.png`
 * and friends were 100% opaque with a pure-black field over roughly 73% of
 * their pixels. On a light browser tab, in a bookmark bar, on an iOS home
 * screen and in the PWA switcher that reads as a black square with a small logo
 * inside it, rather than as the logo.
 *
 * The recovery is exact rather than a guess, because the artwork is pink and
 * white on *pure* black. Compositing a source S over black gives
 * `out = S * a`, so the original is recoverable:
 *
 *   a   = max(r, g, b) / 255      the brightest channel is the coverage
 *   rgb = rgb / a                 un-premultiply back to the source colour
 *
 * Anti-aliased edges, the soft spray drips and the open interior of the crown
 * all come back as partial alpha, which is what the flattening destroyed.
 *
 *   node scripts/stripIconBackground.mjs            # rewrite the icons in place
 *   node scripts/stripIconBackground.mjs --check    # report, change nothing
 *
 * Re-running is safe: an already-transparent file has a transparent corner and
 * is skipped.
 */

import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const ROOT = process.cwd()
const CHECK = process.argv.includes('--check')

/** The master the other sizes are derived from. */
const SOURCE = 'public/logo/fav_icon.png'

/** Everything Next.js serves by file convention, plus the master itself. */
const TARGETS = [
  { file: 'public/logo/fav_icon.png', size: 512 },
  { file: 'app/icon.png', size: 512 },
  { file: 'app/apple-icon.png', size: 180 },
]

/** The sizes that go into favicon.ico. 48 is what Windows uses for shortcuts. */
const ICO_SIZES = [16, 32, 48]

/**
 * Un-premultiply an RGBA buffer that was flattened onto black.
 *
 * Below `FLOOR` the division amplifies JPEG-ish noise into bright confetti in
 * what should be empty space, so those pixels are pinned to fully transparent.
 */
const FLOOR = 8

function blackToAlpha(data) {
  for (let i = 0; i < data.length; i += 4) {
    const a = Math.max(data[i], data[i + 1], data[i + 2])
    if (a <= FLOOR) {
      data[i] = data[i + 1] = data[i + 2] = data[i + 3] = 0
      continue
    }
    const scale = 255 / a
    data[i] = Math.min(255, Math.round(data[i] * scale))
    data[i + 1] = Math.min(255, Math.round(data[i + 1] * scale))
    data[i + 2] = Math.min(255, Math.round(data[i + 2] * scale))
    data[i + 3] = a
  }
  return data
}

/** Fraction of pixels that are opaque, as a proxy for "has a background". */
function opaqueShare(data) {
  let opaque = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] > 200) opaque++
  return opaque / (data.length / 4)
}

/**
 * A minimal ICO container.
 *
 * sharp cannot write .ico, but the format is trivial when every entry is a
 * PNG: a 6-byte header, a 16-byte directory entry per image, then the PNG
 * payloads. Every browser since IE11 reads PNG-in-ICO.
 */
function buildIco(pngs) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0) // reserved
  header.writeUInt16LE(1, 2) // type: icon
  header.writeUInt16LE(pngs.length, 4)

  let offset = 6 + pngs.length * 16
  const entries = pngs.map(({ size, data }) => {
    const e = Buffer.alloc(16)
    e.writeUInt8(size >= 256 ? 0 : size, 0) // width, 0 means 256
    e.writeUInt8(size >= 256 ? 0 : size, 1) // height
    e.writeUInt8(0, 2) // palette size: not paletted
    e.writeUInt8(0, 3) // reserved
    e.writeUInt16LE(1, 4) // colour planes
    e.writeUInt16LE(32, 6) // bits per pixel
    e.writeUInt32LE(data.length, 8)
    e.writeUInt32LE(offset, 12)
    offset += data.length
    return e
  })

  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)])
}

async function main() {
  const srcPath = path.join(ROOT, SOURCE)
  const { data, info } = await sharp(await readFile(srcPath))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const before = opaqueShare(data)
  console.log(`${SOURCE}  ${info.width}x${info.height}  opaque ${(before * 100).toFixed(1)}%`)

  if (before < 0.95) {
    console.log('Already transparent — nothing to do.')
    return
  }
  if (CHECK) {
    console.log('--check: would rewrite', [...TARGETS.map((t) => t.file), 'app/favicon.ico'].join(', '))
    return
  }

  const cut = sharp(blackToAlpha(data), {
    raw: { width: info.width, height: info.height, channels: 4 },
  })

  for (const { file, size } of TARGETS) {
    const out = await cut
      .clone()
      .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png({ compressionLevel: 9, palette: false })
      .toBuffer()
    await writeFile(path.join(ROOT, file), out)
    console.log(`  wrote ${file}  ${size}px  ${(out.length / 1024).toFixed(0)} KB`)
  }

  const pngs = []
  for (const size of ICO_SIZES) {
    pngs.push({
      size,
      data: await cut
        .clone()
        .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png({ compressionLevel: 9 })
        .toBuffer(),
    })
  }
  const ico = buildIco(pngs)
  await writeFile(path.join(ROOT, 'app/favicon.ico'), ico)
  console.log(`  wrote app/favicon.ico  ${ICO_SIZES.join('/')}px  ${(ico.length / 1024).toFixed(1)} KB`)
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exitCode = 1
})
