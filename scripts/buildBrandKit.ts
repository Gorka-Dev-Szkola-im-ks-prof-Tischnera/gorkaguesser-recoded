/**
 * Packs the press / marketing kit served from /branding.
 *
 *   npm run brand:kit
 *
 * Reads the brand from app/(public)/(site)/branding/brand.ts, the same data the
 * page shows, writes the palette in a few formats plus LICENSE.txt into
 * public/branding/, and zips all of it with the logo, the pictures and the
 * fonts we may give away into public/branding/gorkaguesser-brand-kit.zip.
 *
 * Re-run it whenever a file, a font or a colour of the brand changes: the output
 * is committed, so the zip is a plain static file in production, and the page
 * hides it when its palette is not today's.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { zipSync, strToU8, type Zippable } from 'fflate'
import sharp from 'sharp'
import {
  BRAND_ACCENTS,
  BRAND_COLORS,
  BRAND_FILES,
  BRAND_FONTS,
  BRAND_NEUTRALS,
  LICENCE_NO,
  LICENCE_YES,
  type BrandColor,
} from '../app/(public)/(site)/branding/brand'

const ROOT = path.resolve(__dirname, '..')
const OUT = path.join(ROOT, 'public/branding')
const ZIP_NAME = 'gorkaguesser-brand-kit.zip'

/** A file by its address on the site: from public/, or from app/ for the icon Next serves itself. */
function onDisk(href: string): string {
  const inPublic = path.join(ROOT, 'public', href)
  return existsSync(inPublic) ? inPublic : path.join(ROOT, 'app', href)
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function slug(name: string) {
  return name
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const paletteJson = JSON.stringify(
  BRAND_COLORS.map(({ name, hex, role }) => ({ name, hex, rgb: rgb(hex), role })),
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
  const row = (colors: BrandColor[], y: number) =>
    colors
      .map((c, i) => {
        const x = 60 + i * (sw + gap)
        return `
  <rect x="${x + 8}" y="${y + 8}" width="${sw}" height="240" fill="#141118"/>
  <rect x="${x}" y="${y}" width="${sw}" height="240" fill="${c.hex}" stroke="#141118" stroke-width="6"/>
  <text x="${x}" y="${y + 294}" font-family="sans-serif" font-weight="700" font-size="30" fill="#141118">${c.name}</text>
  <text x="${x}" y="${y + 334}" font-family="monospace" font-size="26" fill="#3b3346">${c.hex.toUpperCase()}</text>`
      })
      .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${140 + rowH * 2}" viewBox="0 0 ${W} ${140 + rowH * 2}">
  <rect width="100%" height="100%" fill="#fff8ec"/>
  <text x="60" y="90" font-family="sans-serif" font-weight="800" font-size="48" fill="#141118">GÓRKAGUESSER: PALETA</text>
  ${row(BRAND_ACCENTS, 130)}
  ${row(BRAND_NEUTRALS, 130 + rowH)}
</svg>
`
}

const sentence = (s: string) => `${s[0].toUpperCase()}${s.slice(1)}.`

const licence = `Licencja materiałów marki GórkaGuesser

Logo, znak, ikona i grafiki w tej paczce są własnością twórców GórkaGuessera
(gorkaguesser.pl). Udostępniamy je na poniższych warunkach. Pobierając pliki
albo ich używając, zgadzasz się na te warunki.

MOŻESZ
${LICENCE_YES.map((l) => `  + ${sentence(l)}`).join('\n')}

NIE MOŻESZ
${LICENCE_NO.map((l) => `  - ${sentence(l)}`).join('\n')}

FONTY
${BRAND_FONTS.map((f) => `  ${f.name}: ${f.licence}${f.file ? ', w paczce' : `, do pobrania u autorów: ${f.source}`}.`).join('\n')}
  Teksty licencji leżą obok fontów. Tych plików powyższe zakazy nie dotyczą.

PALETA
  Kody kolorów możesz stosować swobodnie w materiałach o GórkaGuesserze.

BRAK GWARANCJI
  Materiały są udostępniane "tak jak są". Możemy zmienić te warunki albo
  cofnąć zgodę na konkretne użycie. Aktualna wersja zawsze jest na
  gorkaguesser.pl/branding.

KONTAKT
  Inne użycie, współpraca albo zgoda na merch: gorkaguesser.pl/contact
`

/** Every font we may give away, next to the text of its licence. */
const fontFiles = BRAND_FONTS.flatMap((f) => [f.file, f.terms]).filter((href) => href !== undefined)

const readme = `GórkaGuesser brand kit
======================

Paczka dla prasy, twórców i szkolnych mediów. Aktualna wersja:
https://gorkaguesser.pl/branding

ZAWARTOŚĆ
  logo/
${BRAND_FILES.map((f) => `    ${f.save.padEnd(27)}${f.label} (${f.note})`).join('\n')}
  palette/
    palette.png, palette.svg   arkusz z kolorami
    palette.json, palette.css  kody do stron i aplikacji
    palette.gpl                paleta do GIMP, Inkscape i Krita
  fonts/
${fontFiles.map((href) => `    ${path.basename(href)}`).join('\n')}

KOLORY
${BRAND_COLORS.map((c) => `  ${c.hex.toUpperCase()}  ${c.name.padEnd(14)} ${c.role}`).join('\n')}

FONTY
${BRAND_FONTS.map((f) => `  ${f.name.padEnd(12)} ${f.role} ${f.licence}.`).join('\n')}
  Pliki .woff2 są do stron. Do programu graficznego weź z Google Fonts
  oryginały: Paytone One (zamiast GG Titling) i Saira Semi Condensed (zamiast
  GG Text).

ZASADY W SKRÓCIE
  Zostaw wokół logo pusty margines co najmniej wysokości korony.
  Nie zmieniaj kolorów, proporcji ani napisu w logo.
  Logo stawiaj na ciemnym: na Ink (#141118) albo na kolorach ściany.

Warunki użycia: LICENSE.txt
`

async function main() {
  mkdirSync(OUT, { recursive: true })

  const svg = paletteSvg()
  const png = await sharp(Buffer.from(svg)).png({ palette: true }).toBuffer()

  const generated: Record<string, Uint8Array> = {
    'palette/palette.json': strToU8(paletteJson),
    'palette/palette.css': strToU8(paletteCss),
    'palette/palette.gpl': strToU8(paletteGpl),
    'palette/palette.svg': strToU8(svg),
    'palette/palette.png': png,
    'LICENSE.txt': strToU8(licence),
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
  for (const file of BRAND_FILES) put(`logo/${file.save}`, readFileSync(onDisk(file.href)))
  for (const href of fontFiles) put(`fonts/${path.basename(href)}`, readFileSync(onDisk(href)))

  const zip = zipSync(kit, { level: 6, mtime: new Date('2027-01-01T12:00:00Z') })
  writeFileSync(path.join(OUT, ZIP_NAME), zip)

  console.log(`brand kit: ${Object.keys(kit).length} files, ${(zip.length / 1024 / 1024).toFixed(1)} MB -> public/branding/${ZIP_NAME}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
