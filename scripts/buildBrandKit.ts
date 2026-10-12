/**
 * Packs the press / marketing kit served from /branding.
 *
 *   npm run brand:kit
 *
 * Reads the file list and palette from lib/brandKit.ts, writes the palette in a
 * few formats plus LICENSE.txt into public/branding/, and zips all of it with
 * the logos, icons, banners and mascot into public/branding/gorkaguesser-brand-kit.zip.
 *
 * Re-run it whenever a file in BRAND_GROUPS or a colour changes; the output is
 * committed so the zip is a plain static file in production.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { zipSync, strToU8, type Zippable } from 'fflate'
import sharp from 'sharp'
import {
  BRAND_ACCENTS,
  BRAND_COLORS,
  BRAND_FONTS,
  BRAND_GROUPS,
  BRAND_LICENSE_TEXT,
  BRAND_NEUTRALS,
} from '../lib/brandKit'

const ROOT = path.resolve(__dirname, '..')
const OUT = path.join(ROOT, 'public/branding')
const ZIP_NAME = 'gorkaguesser-brand-kit.zip'

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function slug(name: string) {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const paletteJson = JSON.stringify(
  BRAND_COLORS.map(({ name, token, hex, role }) => ({ name, token, hex, rgb: rgb(hex), role })),
  null,
  2,
)

const paletteCss = `/* GórkaGuesser brand palette. Source: gorkaguesser.pl/branding */
:root {
${BRAND_COLORS.map((c) => `  --gg-${slug(c.name)}: ${c.hex}; /* ${c.role} */`).join('\n')}
}
`

const paletteGpl = `GIMP Palette
Name: GorkaGuesser
Columns: 6
#
${BRAND_COLORS.map((c) => `${rgb(c.hex).map((v) => String(v).padStart(3)).join(' ')}\t${c.name}`).join('\n')}
`

/** A printable swatch sheet, one row of accents and one of neutrals. */
function paletteSvg() {
  const sw = 270
  const gap = 30
  const W = 60 * 2 + BRAND_ACCENTS.length * sw + (BRAND_ACCENTS.length - 1) * gap
  const rowH = 380
  const row = (colors: typeof BRAND_ACCENTS, y: number) =>
    colors
      .map((c, i) => {
        const x = 60 + i * (sw + gap)
        return `
  <rect x="${x}" y="${y}" width="${sw}" height="240" fill="${c.hex}" stroke="#141118" stroke-width="6"/>
  <text x="${x}" y="${y + 290}" font-family="sans-serif" font-weight="700" font-size="30" fill="#141118">${c.name}</text>
  <text x="${x}" y="${y + 330}" font-family="monospace" font-size="26" fill="#5c5448">${c.hex.toUpperCase()}</text>`
      })
      .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${140 + rowH * 2}" viewBox="0 0 ${W} ${140 + rowH * 2}">
  <rect width="100%" height="100%" fill="#f4efe3"/>
  <text x="60" y="90" font-family="sans-serif" font-weight="800" font-size="48" fill="#141118">GÓRKAGUESSER  PALETA</text>
  ${row(BRAND_ACCENTS, 130)}
  ${row(BRAND_NEUTRALS, 130 + rowH)}
</svg>
`
}

const readme = `GórkaGuesser brand kit
======================

Paczka dla prasy, twórców i szkolnych mediów. Aktualna wersja:
https://gorkaguesser.pl/branding

ZAWARTOŚĆ
${BRAND_GROUPS.map((g) => `  ${g.id}/\n${g.files.map((f) => `    ${path.basename(f.zip)}  (${f.label})`).join('\n')}`).join('\n')}
  palette/
    palette.png, palette.svg   arkusz z kolorami
    palette.json, palette.css  kody do stron i aplikacji
    palette.gpl                paleta do GIMP, Inkscape, Krita
  fonts/
    Zupiter.otf                font nagłówków (CC0)

KOLORY
${BRAND_COLORS.map((c) => `  ${c.hex.toUpperCase()}  ${c.name.padEnd(14)} ${c.role}`).join('\n')}

FONTY
${BRAND_FONTS.map((f) => `  ${f.name.padEnd(28)} ${f.role}. ${f.license}${f.bundled ? ', w paczce' : `, pobierz: ${f.source}`}`).join('\n')}

ZASADY W SKRÓCIE
  Zostaw wokół logo pusty margines co najmniej wysokości korony.
  Nie zmieniaj kolorów, proporcji ani napisu w logo.
  Na jasnym tle stawiaj logo na kafelku Ink (#141118) lub Night Wall (#0f0a17).

Warunki użycia: LICENSE.txt
`

async function main() {
  mkdirSync(OUT, { recursive: true })

  const svg = paletteSvg()
  const png = await sharp(Buffer.from(svg)).png().toBuffer()

  const generated: Record<string, Uint8Array> = {
    'palette/palette.json': strToU8(paletteJson),
    'palette/palette.css': strToU8(paletteCss),
    'palette/palette.gpl': strToU8(paletteGpl),
    'palette/palette.svg': strToU8(svg),
    'palette/palette.png': png,
    'LICENSE.txt': strToU8(BRAND_LICENSE_TEXT),
  }

  // The small text files and the swatch sheet are also served on their own.
  for (const [zipPath, data] of Object.entries(generated)) {
    writeFileSync(path.join(OUT, path.basename(zipPath)), data)
  }

  const kit: Zippable = {}
  const put = (p: string, data: Uint8Array) => {
    kit[`gorkaguesser-brand-kit/${p}`] = data
  }

  put('README.txt', strToU8(readme))
  for (const [p, data] of Object.entries(generated)) put(p, data)
  for (const group of BRAND_GROUPS) {
    for (const file of group.files) put(file.zip, readFileSync(path.join(ROOT, file.src)))
  }
  for (const font of BRAND_FONTS.filter((f) => f.bundled)) {
    put(`fonts/${font.name}.otf`, readFileSync(path.join(ROOT, `public/gg/fonts/${font.name}.otf`)))
  }

  const zip = zipSync(kit, { level: 6, mtime: new Date('2026-01-01T00:00:00Z') })
  writeFileSync(path.join(OUT, ZIP_NAME), zip)

  console.log(`brand kit: ${Object.keys(kit).length} files, ${(zip.length / 1024 / 1024).toFixed(1)} MB -> public/branding/${ZIP_NAME}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
