import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { BRAND_COLORS } from './brand'

const DIR = '/branding'
const onDisk = (name: string) => path.join(process.cwd(), 'public', DIR, name)

/** What `npm run brand:kit` leaves in public/branding besides the zip. */
const EXTRAS = [
  { href: `${DIR}/palette.png`, name: 'Arkusz PNG' },
  { href: `${DIR}/palette.svg`, name: 'Arkusz SVG' },
  { href: `${DIR}/palette.css`, name: 'CSS' },
  { href: `${DIR}/palette.json`, name: 'JSON' },
  { href: `${DIR}/palette.gpl`, name: 'GIMP i Krita' },
]

/**
 * The packed kit, read once at build. It is made by hand and committed, so an old one can lie there after the brand has changed: `null` when
 * there is none or when its palette is not today's, because then its logo is not today's either.
 */
export function brandKit(): { zip: string; size: string; licence: string; palette: typeof EXTRAS } | null {
  try {
    const palette = JSON.parse(readFileSync(onDisk('palette.json'), 'utf8')) as { hex: string }[]
    if (palette.map((c) => c.hex).join() !== BRAND_COLORS.map((c) => c.hex).join()) return null
    const zip = 'gorkaguesser-brand-kit.zip'
    const mb = statSync(onDisk(zip)).size / 1024 / 1024
    return { zip: `${DIR}/${zip}`, size: `${mb.toFixed(1).replace('.', ',')} MB`, licence: `${DIR}/LICENSE.txt`, palette: EXTRAS }
  } catch {
    return null
  }
}
