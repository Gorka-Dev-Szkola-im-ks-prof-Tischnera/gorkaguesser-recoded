#!/usr/bin/env node
/**
 * Render the Codex style board to a PNG.
 *
 *   node docs/design/codex/render.mjs
 *
 * Opens board.html (next to this file) in headless Chromium at 2400 px wide,
 * waits for the brand fonts and every image, and writes a full-page screenshot
 * to docs/design/codex-reference-board.png (repacked losslessly with sharp). The board only links art from
 * public/, so re-running after new art lands just picks it up.
 */
import fs from 'node:fs'
import { createRequire } from 'node:module'
import sharp from 'sharp'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

// Playwright is not a project dependency: a CommonJS require also finds a
// global install through NODE_PATH, which a bare ESM import would not.
let chromium
try {
  ;({ chromium } = createRequire(import.meta.url)('playwright'))
} catch {
  console.error('Playwright is not installed. Run: npx playwright install chromium (or npm i -g playwright).')
  process.exit(1)
}

const here = path.dirname(fileURLToPath(import.meta.url))
const page = path.join(here, 'board.html')
const out = path.resolve(here, '..', 'codex-reference-board.png')

const browser = await chromium.launch()
try {
  const tab = await browser.newPage({ viewport: { width: 2400, height: 1200 }, deviceScaleFactor: 1 })
  await tab.goto(pathToFileURL(page).href, { waitUntil: 'load' })
  await tab.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r }))))
  })
  const broken = await tab.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src')))
  if (broken.length) throw new Error(`images that did not load: ${broken.join(', ')}`)
  // Chromium writes a loosely packed PNG; a lossless repack makes it about four times smaller.
  const shot = await tab.screenshot({ fullPage: true, type: 'png' })
  const buf = await sharp(shot).png({ compressionLevel: 9, adaptiveFiltering: true, effort: 10 }).toBuffer()
  fs.writeFileSync(out, buf)
  console.log(`${path.relative(process.cwd(), out)}: ${Math.round(buf.length / 1024)} KB`)
} finally {
  await browser.close()
}
