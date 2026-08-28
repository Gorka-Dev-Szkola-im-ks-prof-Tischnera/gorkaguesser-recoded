/**
 * Downscale the mascot poses for the always-on dock.
 *
 * The twelve blob-*.png are 1024x1024 and ~1 MB each. That is a fine price for
 * a decorative sticker a page shows once, and a bad one for GorekDock, which
 * renders a pose at 52-78 px on every single (app) route. These -sm copies are
 * 256 px wide; the originals stay untouched for the sticker call sites.
 *
 *   node scripts/blob-sm.mjs
 *
 * Idempotent: re-running just rewrites the same outputs.
 */
import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const DIR = path.join(process.cwd(), 'public', 'gg', 'assets')
const WIDTH = 256

const files = (await readdir(DIR)).filter(
  (f) => f.startsWith('blob-') && f.endsWith('.png') && !f.endsWith('-sm.png'),
)

let before = 0
let after = 0

for (const file of files) {
  const src = path.join(DIR, file)
  const out = path.join(DIR, file.replace(/\.png$/, '-sm.png'))

  before += (await stat(src)).size

  // No palette quantisation: png({ palette: true }) runs libimagequant, which
  // silently drops the alpha channel and leaves a white box behind.
  await sharp(src)
    .resize({ width: WIDTH, withoutEnlargement: true })
    .png({ compressionLevel: 9 })
    .toFile(out)

  const size = (await stat(out)).size
  after += size
  console.log(`${file.padEnd(26)} -> ${path.basename(out).padEnd(29)} ${(size / 1024).toFixed(0).padStart(5)} KB`)
}

console.log(
  `\n${files.length} poses: ${(before / 1048576).toFixed(1)} MB -> ${(after / 1048576).toFixed(2)} MB`,
)
