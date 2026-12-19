/**
 * The press / marketing kit.
 *
 * One list read by two consumers: `scripts/buildBrandKit.ts`, which packs the
 * downloadable zip, and `/branding`, which shows the same files and colours on
 * the page. Keeping them in one place is the point: a colour added here lands
 * in the zip, the CSS, the GIMP palette and the page swatches at once.
 *
 * The hex values mirror the accent and ink tokens at the top of
 * `app/globals.css`. Accents are identical in both schemes there, so they are
 * listed once here.
 */

export interface BrandColor {
  name: string
  token: string
  hex: string
  role: string
  /** Text colour that reads on top of the swatch. */
  on: string
}

export const BRAND_ACCENTS: BrandColor[] = [
  { name: 'Górka Pink', token: '--gg-pink', hex: '#ff3d9a', role: 'Kolor wiodący, logo, CTA', on: '#141118' },
  { name: 'Marker Yellow', token: '--gg-yellow', hex: '#ffd02e', role: 'Taśmy, ostrzeżenia, wyróżnienia', on: '#141118' },
  { name: 'Spray Purple', token: '--gg-purple', hex: '#7b2ff2', role: 'Cienie tekstu, linki, numery', on: '#ffffff' },
  { name: 'Wlepka Lime', token: '--gg-lime', hex: '#8fd41f', role: 'Sukces, poprawna odpowiedź', on: '#141118' },
  { name: 'Y2K Cyan', token: '--gg-cyan', hex: '#22c9e0', role: 'Informacje, mapa', on: '#141118' },
  { name: 'Tag Orange', token: '--gg-orange', hex: '#ff6b1a', role: 'Seria, ogień, pilne', on: '#141118' },
]

export const BRAND_NEUTRALS: BrandColor[] = [
  { name: 'Ink', token: '--gg-ink', hex: '#141118', role: 'Obrys, tekst w jasnym motywie', on: '#ffffff' },
  { name: 'Night Wall', token: '--gg-body (dark)', hex: '#0f0a17', role: 'Tło w ciemnym motywie', on: '#f5edff' },
  { name: 'Night Card', token: '--gg-card (dark)', hex: '#241b33', role: 'Karty w ciemnym motywie', on: '#f5edff' },
  { name: 'Paper', token: '--gg-body', hex: '#f4efe3', role: 'Tło w jasnym motywie', on: '#141118' },
  { name: 'Card Cream', token: '--gg-card', hex: '#fdfbf6', role: 'Karty w jasnym motywie', on: '#141118' },
  { name: 'Halo', token: '--gg-halo', hex: '#ffffff', role: 'Kremowa obwódka naklejek', on: '#141118' },
]

export const BRAND_COLORS = [...BRAND_ACCENTS, ...BRAND_NEUTRALS]

export interface BrandFont {
  name: string
  role: string
  license: string
  /** Shipped inside the zip. Only true where the licence allows redistribution. */
  bundled: boolean
  /** Where to get it when it is not bundled. */
  source?: string
}

export const BRAND_FONTS: BrandFont[] = [
  { name: 'Zupiter', role: 'Nagłówki, przyciski', license: 'CC0', bundled: true },
  {
    name: 'Paytone One',
    role: 'Liczby, wyniki, waluta',
    license: 'SIL OFL 1.1',
    bundled: false,
    source: 'https://fonts.google.com/specimen/Paytone+One',
  },
  {
    name: 'Saira Semi Condensed',
    role: 'Etykiety, tekst UI',
    license: 'SIL OFL 1.1',
    bundled: false,
    source: 'https://fonts.google.com/specimen/Saira+Semi+Condensed',
  },
  {
    name: 'Space Grotesk / Space Mono',
    role: 'Zamienniki i tekst ciągły',
    license: 'SIL OFL 1.1',
    bundled: false,
    source: 'https://fonts.google.com/specimen/Space+Grotesk',
  },
]

export interface BrandFile {
  /** Path inside the zip. */
  zip: string
  /** Source under `public/` (or `app/` for the icons Next serves itself). */
  src: string
  label: string
  /** Public URL for a direct download on the page, when the file is served. */
  href?: string
}

export interface BrandGroup {
  id: string
  title: string
  note: string
  /** Paints the preview on a dark tile instead of a light one. */
  dark?: boolean
  files: BrandFile[]
}

export const BRAND_GROUPS: BrandGroup[] = [
  {
    id: 'logo',
    title: 'Logo',
    note: 'Główny znak: graffiti z koroną. Przezroczyste tło, działa na ciemnym i jasnym.',
    dark: true,
    files: [
      { zip: 'logo/gorkaguesser-logo.png', src: 'public/gg/assets/logo.png', label: 'Logo 2000 px', href: '/gg/assets/logo.png' },
      { zip: 'logo/gorkaguesser-logo-small.png', src: 'public/gg/assets/logo-email.png', label: 'Logo małe', href: '/gg/assets/logo-email.png' },
      { zip: 'logo/gorkaguesser-mark.jpg', src: 'public/gg/assets/gg-mark.jpg', label: 'Znak G na czarnym', href: '/gg/assets/gg-mark.jpg' },
    ],
  },
  {
    id: 'icon',
    title: 'Ikona aplikacji',
    note: 'Kwadratowa ikona do awatarów, serwerów Discord i skrótów.',
    files: [
      { zip: 'icon/gorkaguesser-icon-512.png', src: 'app/icon.png', label: 'Ikona 512 px', href: '/icon.png' },
      { zip: 'icon/favicon.ico', src: 'app/favicon.ico', label: 'favicon.ico', href: '/favicon.ico' },
    ],
  },
  {
    id: 'social',
    title: 'Social i bannery',
    note: 'Gotowe grafiki do postów, zapowiedzi i podglądów linków.',
    dark: true,
    files: [
      { zip: 'social/gorkaguesser-og-1200x630.jpg', src: 'public/opengraph/gg-og.jpg', label: 'Karta OG 1200×630', href: '/opengraph/gg-og.jpg' },
      { zip: 'social/gorkaguesser-banner-1635x720.png', src: 'public/banners/bacground_banner_main.png', label: 'Banner 1635×720', href: '/banners/bacground_banner_main.png' },
    ],
  },
  {
    id: 'mascot',
    title: 'Maskotka',
    note: 'Blob w kilku nastrojach. Naklejki z przezroczystym tłem.',
    files: ['idle', 'celebrate', 'cool', 'thinking', 'shocked', 'laughing', 'money', 'sad'].map((mood) => ({
      zip: `mascot/blob-${mood}.png`,
      src: `public/gg/assets/blob-${mood}.png`,
      label: `Blob ${mood}`,
      href: `/gg/assets/blob-${mood}.png`,
    })),
  },
  {
    id: 'legacy',
    title: 'Stare logo',
    note: 'Gradientowa pinezka z pierwszej wersji. Tylko do materiałów archiwalnych.',
    files: [
      { zip: 'legacy/gorkaguesser-pin-wordmark.png', src: 'public/logo/GG_Logo_text_below.png', label: 'Pinezka z napisem', href: '/logo/GG_Logo_text_below.png' },
      { zip: 'legacy/gorkaguesser-pin.png', src: 'public/logo/GG_Logo_Notxt_nobg.png', label: 'Sama pinezka', href: '/logo/GG_Logo_Notxt_nobg.png' },
    ],
  },
]

export const BRAND_KIT_DIR = '/branding'
export const BRAND_KIT_ZIP = `${BRAND_KIT_DIR}/gorkaguesser-brand-kit.zip`

/** The usage licence, shared verbatim by the zip's LICENSE.txt and the page. */
export const BRAND_LICENSE_TITLE = 'Licencja materiałów marki GórkaGuesser'

export const BRAND_LICENSE_ALLOWED = [
  'Pisanie, mówienie i robienie materiałów o GórkaGuesserze: artykuły, posty, filmy, streamy, prezentacje, gazetki szkolne.',
  'Linkowanie do gorkaguesser.pl z użyciem logo lub ikony.',
  'Skalowanie plików i umieszczanie ich na tle z palety marki.',
  'Twórczość fanowska niekomercyjna, jeśli jasno wynika z niej, że to nie jest oficjalny materiał.',
]

export const BRAND_LICENSE_FORBIDDEN = [
  'Zmienianie kształtu, proporcji, kolorów lub napisu w logo, dokładanie efektów i obracanie znaku.',
  'Sugerowanie, że GórkaGuesser sponsoruje, popiera lub współtworzy Twój projekt, bez naszej zgody.',
  'Używanie logo, nazwy lub maskotki jako części własnej marki, aplikacji, domeny albo konta.',
  'Sprzedaż merchu, naklejek, druku i innych produktów z materiałami marki bez pisemnej zgody.',
  'Używanie materiałów w treściach obraźliwych, wprowadzających w błąd lub łamiących regulamin serwisu.',
]

export const BRAND_LICENSE_TEXT = `${BRAND_LICENSE_TITLE}

Wszystkie logotypy, znaki, ikony, maskotka i grafiki w tej paczce są własnością
twórców GórkaGuessera (gorkaguesser.pl). Udostępniamy je na poniższych
warunkach. Pobierając lub używając plików, akceptujesz te warunki.

MOŻESZ
${BRAND_LICENSE_ALLOWED.map((l) => `  + ${l}`).join('\n')}

NIE MOŻESZ
${BRAND_LICENSE_FORBIDDEN.map((l) => `  - ${l}`).join('\n')}

CZCIONKI
  Zupiter jest w domenie publicznej (CC0) i jest dołączony do paczki.
  Palamecia Titling i Pakenham są fontami komercyjnymi Typodermic Fonts i nie
  wolno ich redystrybuować, dlatego nie ma ich w paczce. Zamienniki: Space
  Grotesk i Space Mono (SIL OFL 1.1, Google Fonts).

PALETA
  Kody kolorów możesz stosować swobodnie w materiałach o GórkaGuesserze.

BRAK GWARANCJI
  Materiały są udostępniane "tak jak są". Możemy zmienić te warunki lub
  cofnąć zgodę na konkretne użycie. Aktualna wersja zawsze jest na
  gorkaguesser.pl/branding.

KONTAKT
  Pytania o inne użycie, współpracę lub zgodę na merch: gorkaguesser.pl/contact
`
