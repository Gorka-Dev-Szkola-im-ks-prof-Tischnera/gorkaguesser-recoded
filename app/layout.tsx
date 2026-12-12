import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { SEASON_FONT_VARIABLES } from '@/lib/shopFontFaces'
import {
  Space_Grotesk,
  Space_Mono,
  Rajdhani,
  Orbitron,
  Crimson_Pro,
  Exo_2,
  Cinzel,
  Share_Tech_Mono,
  Playfair_Display,
  Nunito,
  Bebas_Neue,
  Dancing_Script,
  Fira_Code,
} from 'next/font/google'
import './globals.css'
/* After globals.css: the game shell's HUD, dock, sheets and route transitions. */
import '@/components/shell/shell.css'
import { Toaster } from '@/components/ui/sonner'
import CookieConsent from '@/components/CookieConsent'
import ThemeProvider from '@/components/ThemeProvider'
import AccessibilityProvider from '@/components/AccessibilityProvider'
import { A11Y_BOOT_SCRIPT } from '@/lib/accessibility'
import { SITE_URL as SITE_URL_ENV } from '@/lib/siteUrl'
import { AD_CLIENT, anyAdSlotConfigured } from '@/lib/adSlots'
import { siteNoindex } from '@/lib/siteIndexing'

/* ── Brand faces ──────────────────────────────────────────────────────────
   Zupiter carries the headlines, Palamecia every numeral, Pakenham the UI
   labels, Gwibble the handwritten asides. Self-hosted from public/gg/fonts.
   ─────────────────────────────────────────────────────────────────────────── */
const zupiter = localFont({
  src: '../public/gg/fonts/Zupiter.otf',
  variable: '--font-zupiter',
  display: 'swap',
})
const palamecia = localFont({
  src: '../public/gg/fonts/PalameciaTitling.otf',
  variable: '--font-palamecia',
  display: 'swap',
})
const pakenham = localFont({
  src: '../public/gg/fonts/PakenhamRg.otf',
  variable: '--font-pakenham',
  display: 'swap',
})
const gwibble = localFont({
  src: '../public/gg/fonts/Gwibble.ttf',
  variable: '--font-gwibble',
  display: 'swap',
})

const spaceGrotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-space-grotesk', display: 'swap' })
const spaceMono = Space_Mono({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-space-mono', display: 'swap' })

/* ── Purchasable shop fonts ───────────────────────────────────────────────
   These back lib/shopFonts.ts. They used to arrive through a blocking
   <link> to fonts.googleapis.com, which the `font-src 'self'` CSP in
   next.config.ts forbids; next/font self-hosts them at build time instead.
   ─────────────────────────────────────────────────────────────────────────── */
const rajdhani = Rajdhani({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-shop-rajdhani', display: 'swap' })
const orbitron = Orbitron({ subsets: ['latin'], variable: '--font-shop-orbitron', display: 'swap' })
const crimsonPro = Crimson_Pro({ subsets: ['latin'], variable: '--font-shop-crimson', display: 'swap' })
const exo2 = Exo_2({ subsets: ['latin'], variable: '--font-shop-exo2', display: 'swap' })
const cinzel = Cinzel({ subsets: ['latin'], variable: '--font-shop-cinzel', display: 'swap' })
const shareTechMono = Share_Tech_Mono({ subsets: ['latin'], weight: '400', variable: '--font-shop-sharetech', display: 'swap' })
const playfair = Playfair_Display({ subsets: ['latin'], variable: '--font-shop-playfair', display: 'swap' })
const nunito = Nunito({ subsets: ['latin'], variable: '--font-shop-nunito', display: 'swap' })
const bebas = Bebas_Neue({ subsets: ['latin'], weight: '400', variable: '--font-shop-bebas', display: 'swap' })
const dancing = Dancing_Script({ subsets: ['latin'], variable: '--font-shop-dancing', display: 'swap' })
const firaCode = Fira_Code({ subsets: ['latin'], variable: '--font-shop-fira', display: 'swap' })

const fontVars = [
  zupiter, palamecia, pakenham, gwibble,
  spaceGrotesk, spaceMono,
  rajdhani, orbitron, crimsonPro, exo2, cinzel, shareTechMono,
  playfair, nunito, bebas, dancing, firaCode,
]
  .map((f) => f.variable)
  .concat(SEASON_FONT_VARIABLES)
  .join(' ')

/* `viewportFit: 'cover'` lets the game screens run under the notch and the
   home indicator; the shell pads itself back with the safe-area insets.
   The theme colours match the HUD and dock fills (THEME_COLOR_LIGHT/DARK in
   components/shell/ThemeColorSync.tsx), so the browser chrome continues the
   bar. The media pair covers first paint; ThemeColorSync follows an in-app
   theme choice that differs from the OS. */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fdfbf6' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0713' },
  ],
}

// Origin comes from NEXT_PUBLIC_SITE_URL so a preview build does not emit
// production OpenGraph URLs. See lib/siteUrl.ts.
const SITE_URL = SITE_URL_ENV
const OG_IMAGE = '/opengraph/gg-og.jpg'
const TAGLINE =
  'Rozpoznasz miejsca w swojej szkole? Zgadnij, gdzie w Górce zrobiono to zdjęcie: solo albo w pojedynku 1v1.'

export const metadata: Metadata = {
  /* Lets every route express its OG/Twitter images as a plain absolute path. */
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'GórkaGuesser: zgadnij, gdzie w szkole zrobiono to zdjęcie',
    template: '%s · GórkaGuesser',
  },
  description: TAGLINE,
  applicationName: 'GórkaGuesser',
  keywords: ['GórkaGuesser', 'Górka', 'geoguessr', 'szkoła', 'panorama 360', 'gra', 'ranking'],
  openGraph: {
    title: 'GórkaGuesser 📍',
    description: TAGLINE,
    url: SITE_URL,
    siteName: 'GórkaGuesser',
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: 'GórkaGuesser, gra w zgadywanie miejsc w szkole',
      },
    ],
    locale: 'pl_PL',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GórkaGuesser 📍',
    description: TAGLINE,
    images: [OG_IMAGE],
  },
  /* Icons come from app/icon.png, app/apple-icon.png and app/favicon.ico:
     Next picks those up by convention, so declaring them here as well would
     only emit duplicate <link> tags. */
  /* AdSense site ownership, by meta tag: the loader script below is only on
     the page when an ad slot is configured, so it cannot be what verifies
     the site. public/ads.txt covers the seller side. */
  other: { 'google-adsense-account': AD_CLIENT },
  // A test deploy stays out of search results (lib/siteIndexing.ts). Read at
  // build time here; proxy.ts also sends X-Robots-Tag at runtime.
  ...(siteNoindex() ? { robots: { index: false, follow: false } } : {}),
}

/* Resolved at build time: NEXT_PUBLIC_ADSENSE_SLOT_* are inlined. */
const LOAD_ADSENSE = anyAdSlotConfigured()

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl" className={`${fontVars} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/*
          Google Consent Mode v2. Runs synchronously before AdSense so every
          ad request is stamped with the correct consent state from the start.

          Order of operations:
          1. Define window.dataLayer + gtag()
          2. Default all consent signals to 'denied' for all visitors
          3. If a returning visitor already accepted → update storage and user
             data to 'granted' without waiting for React to mount.
             Personalisation and analytics stay 'denied' for everyone: the site
             only ever requests non-personalised ads and runs no analytics tag
             (same as grantConsent() in components/CookieConsent.tsx).
          4. Always set requestNonPersonalizedAds, whatever the choice
          5. AdSense loads, already aware of the correct consent state, but
             only when this build configures at least one ad slot
             (lib/adSlots.ts anyAdSlotConfigured). With none set there is no
             unit to fill, and a loaded script would let dashboard Auto ads
             place ads outside the env gate and the "never in a round, lobby,
             map or chat" rule. Keep Auto ads off in the AdSense dashboard.
        */}
        <script dangerouslySetInnerHTML={{ __html: `window.dataLayer=window.dataLayer||[];function gtag(){window.dataLayer.push(arguments);}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});(function(){var c=null;try{c=localStorage.getItem('gdpr_consent');}catch(e){}if(c==='accepted'){gtag('consent','update',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'denied',analytics_storage:'denied'});}window.adsbygoogle=window.adsbygoogle||[];window.adsbygoogle.requestNonPersonalizedAds=1;})();` }} />
        {LOAD_ADSENSE && (
          <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AD_CLIENT}`} crossOrigin="anonymous" />
        )}

        {/*
          Accessibility settings, applied before first paint.

          Same reason the consent script above is inline and synchronous: a
          player who turned off motion, straightened the tilts or scaled the
          interface up must not be shown one frame of the design they opted
          out of. See lib/accessibility.ts.
        */}
        <script dangerouslySetInnerHTML={{ __html: A11Y_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        {/* Keyboard users land here first: one Tab, one Enter, past the whole
            navbar. Every group layout marks its content region `#tresc`. */}
        <a
          href="#tresc"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[9999] focus:border-[3px] focus:border-[var(--gg-edge)] focus:bg-[var(--gg-yellow)] focus:px-4 focus:py-2 focus:font-mono focus:text-[12px] focus:font-bold focus:uppercase focus:tracking-[1px] focus:text-[#141118] focus:no-underline"
        >
          Przejdź do treści
        </a>
        <ThemeProvider>
          <AccessibilityProvider>
            {children}
            {/* No `richColors`: the type colour is carried by the stripe and the
                icon chip in globals.css, not by a flat coloured banner. */}
            <Toaster position="top-right" />
            <CookieConsent />
          </AccessibilityProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
