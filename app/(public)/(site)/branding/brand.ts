/*
 * The brand in data: what /branding shows and what `npm run brand:kit` (scripts/buildBrandKit.ts) packs into the zip. Run it after a change here: the
 * page offers the zip only while its palette is the one below.
 */

export interface BrandColor {
  name: string
  hex: string
  role: string
  /** what reads on top of it */
  on: string
}

const INK = '#141118'
const CREAM = '#fff8ec'

export const BRAND_ACCENTS: BrandColor[] = [
  { name: 'Górka Pink', hex: '#ff3d9a', role: 'GRAJ, jeden główny przycisk, Solo', on: INK },
  { name: 'Marker Yellow', hex: '#ffd02e', role: 'To, co bierzesz: nagrody, monety, poziom', on: INK },
  { name: 'Spray Purple', hex: '#7b2ff2', role: 'Ściana, Versus', on: '#ffffff' },
  { name: 'Wlepka Lime', hex: '#8fd41f', role: 'Gotowe, online, XP, Eksploruj', on: INK },
  { name: 'Y2K Cyan', hex: '#22c9e0', role: 'Gemy, informacje, Puzzle', on: INK },
  { name: 'Tag Orange', hex: '#ff6b1a', role: 'Seria, Szybki mecz, sklep', on: INK },
]

export const BRAND_NEUTRALS: BrandColor[] = [
  { name: 'Ink', hex: INK, role: 'Obrysy i tekst na jasnym', on: CREAM },
  { name: 'Paper', hex: CREAM, role: 'Kartki i tekst na ciemnym', on: INK },
  { name: 'Night Paper', hex: '#24094a', role: 'Kartka w kropki pod stronami', on: CREAM },
  { name: 'Wall Top', hex: '#3a0f86', role: 'Góra ściany', on: CREAM },
  { name: 'Wall', hex: '#5d18bd', role: 'Środek ściany', on: CREAM },
  { name: 'Wall Glow', hex: '#93209f', role: 'Dół ściany, gradient 168°', on: CREAM },
]

export const BRAND_COLORS = [...BRAND_ACCENTS, ...BRAND_NEUTRALS]

export interface BrandFile {
  href: string
  /** the name it is saved under */
  save: string
  label: string
  note: string
  /** what it is shown on: dark for the ones with white in them */
  dark?: boolean
}

export const BRAND_LOGO: BrandFile = { href: '/gg/r/brand/logo.png', save: 'gorkaguesser-logo.png', label: 'Logo', note: 'PNG, 547 × 560', dark: true }

export const BRAND_FILES: BrandFile[] = [
  BRAND_LOGO,
  { href: '/gg/r/brand/logo-mark.png', save: 'gorkaguesser-znak.png', label: 'Znak na małe miejsca', note: 'PNG, 553 × 673' },
  { href: '/icon.png', save: 'gorkaguesser-ikona.png', label: 'Ikona', note: 'PNG, 512 × 512', dark: true },
  { href: '/opengraph/gg-og-2027.jpg', save: 'gorkaguesser-karta.jpg', label: 'Obrazek do linków', note: 'JPG, 1200 × 630', dark: true },
]

export interface BrandFont {
  name: string
  role: string
  licence: string
  /** CSS family it is drawn with here */
  family: string
  sample: string
  /** ours to give away, with the text of its licence; the others are at their authors' */
  file?: string
  terms?: string
  source?: string
}

export const BRAND_FONTS: BrandFont[] = [
  { name: 'GG Titling', role: 'Liczby, przyciski i każdy duży napis. Nasza przeróbka Paytone One.', licence: 'SIL OFL 1.1', family: 'var(--font-palamecia)', sample: '1 250 PKT', file: '/gg/fonts/GGTitling-Regular.woff2', terms: '/gg/fonts/OFL-GGTitling.txt' },
  { name: 'GG Text', role: 'Wszystko, co się czyta. Nasza przeróbka Saira Semi Condensed.', licence: 'SIL OFL 1.1', family: 'var(--font-pakenham)', sample: 'Zgadnij, gdzie to jest', file: '/gg/fonts/GGText-Regular.woff2', terms: '/gg/fonts/OFL-GGText.txt' },
  { name: 'Zupiter', role: 'Wersaliki na czarnej taśmie: nazwy części i krótkie fakty.', licence: 'CC0', family: 'var(--font-zupiter)', sample: 'NOWA RUNDA', file: '/gg/fonts/Zupiter.otf' },
  { name: 'Space Mono', role: 'Drobne podpisy i jednostki.', licence: 'SIL OFL 1.1', family: 'var(--font-space-mono)', sample: '12 M DALEJ', source: 'https://fonts.google.com/specimen/Space+Mono' },
]

/** What may be done with the logo and the art. /o-nas shows the same two lists. */
export const LICENCE_YES = [
  'pisać, mówić i robić materiały o GórkaGuesserze: artykuły, posty, filmy, streamy, prezentacje, gazetki szkolne',
  'linkować do gorkaguesser.pl logo albo ikoną',
  'skalować pliki i kłaść je na tle z naszej palety',
  'robić niekomercyjne rzeczy fanowskie, jeśli od razu widać, że to nie jest oficjalny materiał',
]

export const LICENCE_NO = [
  'zmieniać kształtu, proporcji, kolorów ani napisu w logo, dokładać efektów i obracać znaku',
  'sugerować bez naszej zgody, że GórkaGuesser sponsoruje, popiera albo współtworzy Twój projekt',
  'używać logo albo nazwy jako części własnej marki, aplikacji, domeny lub konta',
  'sprzedawać merchu, naklejek, druku i innych rzeczy z naszymi grafikami bez pisemnej zgody',
  'używać ich w treściach obraźliwych, wprowadzających w błąd albo łamiących regulamin',
]
