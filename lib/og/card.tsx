/**
 * The card of a link somebody sends: a room, a player, the puzzle. The wall, the sheet of paper and the logo are one picture
 * (public/opengraph/gg-card-2027.jpg); only the words are drawn here, for every link its own.
 *
 * Rendered with `next/og` (`ImageResponse`), which ships inside Next. It runs through satori, so this is *not* a normal React
 * tree: only a subset of CSS is supported, every element with more than one child needs an explicit `display: flex`, and there
 * is no cascade. Fonts have to be TTF or OTF: the WOFF2 cuts the site uses (GG Titling, GG Text) cannot be read, so the cards use
 * the faces those are made from, Paytone One and Saira Semi Condensed. An OG card bakes the letters into a picture that is passed
 * on by whoever shares the link; all three licences allow that (docs/design/design-system.md).
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'

export const OG_SIZE = { width: 1200, height: 630 }
export const OG_CONTENT_TYPE = 'image/png'

/* The colours of the look. Satori has no CSS variables, so the values are written out. */
const INK = '#141118'
const CREAM = '#fff8ec'
const QUIET = '#d9c8f5'
const PINK = '#ff3d9a'
const YELLOW = '#ffd02e'
const PURPLE = '#a885ff'
const LIME = '#8fd41f'

/** What the torn sheet leaves for the words. */
const ROOM = 704

const inPublic = (...parts: string[]) => readFileSync(path.join(process.cwd(), 'public', ...parts))

/** Read once per process: the files are on disk beside the app. */
let fonts: { name: string; data: Buffer; style: 'normal'; weight: 400 }[] | null = null
let board: string | null = null

/** Fonts array for the ImageResponse options. */
export function ogFonts() {
  fonts ??= [
    { name: 'Title', data: inPublic('gg', 'fonts', 'PaytoneOne-Regular.ttf'), style: 'normal', weight: 400 },
    { name: 'Text', data: inPublic('gg', 'fonts', 'SairaSemiCondensed-Regular.ttf'), style: 'normal', weight: 400 },
    { name: 'Tape', data: inPublic('gg', 'fonts', 'Zupiter.otf'), style: 'normal', weight: 400 },
  ]
  return fonts
}

const boardUrl = () => (board ??= `data:image/jpeg;base64,${inPublic('opengraph', 'gg-card-2027.jpg').toString('base64')}`)

export interface OgStat {
  label: string
  value: string
  tone?: 'yellow' | 'lime' | 'pink' | 'purple' | 'plain'
}

const TONE: Record<NonNullable<OgStat['tone']>, string> = { yellow: YELLOW, lime: LIME, pink: PINK, purple: PURPLE, plain: CREAM }

export interface OgCardProps {
  /** Small uppercase tape at the top: what kind of thing this is. */
  eyebrow: string
  /** The headline. Kept short; it is set very large. */
  title: string
  /** One line under the headline. */
  subtitle?: string
  /** Up to four figures along the bottom. */
  stats?: OgStat[]
  /** Accent colour of the eyebrow tape. */
  accent?: string
}

/** As big as it goes: the longest word fits the sheet, and all of it fits two lines. A capital is about .68 em wide. */
function titleSize(title: string) {
  const longest = Math.max(...title.split(/\s+/).map((word) => word.length))
  const lines = title.length * 104 * 0.69 > ROOM ? 2 : 1
  return Math.max(38, Math.floor(Math.min(lines === 2 ? 84 : 104, ROOM / (longest * 0.69), (ROOM * 1.75) / (title.length * 0.69))))
}

/** The card. Callers wrap this in `new ImageResponse(<OgCard … />, {...OG_SIZE, fonts: ogFonts()})`. */
export function OgCard({ eyebrow, title, subtitle, stats = [], accent = YELLOW }: OgCardProps) {
  const size = titleSize(title)
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', fontFamily: 'Text', color: CREAM }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn by satori, not by a browser */}
      <img src={boardUrl()} width={1200} height={630} alt="" style={{ position: 'absolute', left: 0, top: 0 }} />
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: ROOM + 56, height: '100%', padding: '52px 0 50px 56px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', padding: '12px 24px 8px', background: accent, color: INK, fontFamily: 'Tape', fontSize: 29, letterSpacing: 2, textTransform: 'uppercase', transform: 'rotate(-2deg)', boxShadow: '5px 6px 0 #140930' }}>{eyebrow}</div>
          <div style={{ display: 'flex', width: ROOM, marginTop: 34, fontFamily: 'Title', fontSize: size, lineHeight: 1.06, textTransform: 'uppercase', textShadow: `${Math.ceil(size / 20)}px ${Math.ceil(size / 16)}px 0 ${PINK}` }}>{title}</div>
          {subtitle && <div style={{ display: 'flex', width: ROOM - 20, marginTop: 24, fontSize: 33, lineHeight: 1.3, color: QUIET }}>{subtitle}</div>}
        </div>
        <div style={{ display: 'flex', gap: 16 }}>
          {stats.slice(0, 4).map((s, k) => (
            <div key={s.label} style={{ display: 'flex', flexDirection: 'column', padding: '14px 20px 12px', background: TONE[s.tone ?? 'plain'], color: INK, transform: `rotate(${k % 2 ? 1.6 : -1.6}deg)`, boxShadow: '5px 6px 0 #140930' }}>
              <div style={{ display: 'flex', fontFamily: 'Title', fontSize: 46, lineHeight: 1.1 }}>{s.value}</div>
              <div style={{ display: 'flex', marginTop: 2, fontSize: 25 }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
