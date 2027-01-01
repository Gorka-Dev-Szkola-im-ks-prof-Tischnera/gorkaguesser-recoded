import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { headers } from 'next/headers'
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
import CookieConsent from '@/components/CookieConsent'
import AccessibilityProvider from '@/components/AccessibilityProvider'
import { LayoutGuess } from '@/components/redesign/LayoutGuess'
import { SoundRoot } from '@/components/redesign/Sound'
import { StickerDefs } from '@/components/redesign/StickerDefs'
import { SayHost } from '@/components/redesign/app/SayHost'
import { SHARE_IMAGE } from '@/components/site/metadata'
import { ZOOM_BOOT_SCRIPT, guessLayout } from '@/lib/redesign/layoutGuess'
import { A11Y_BOOT_SCRIPT } from '@/lib/accessibility'
import { SITE_URL as SITE_URL_ENV } from '@/lib/siteUrl'
import { AD_CLIENT, anyAdSlotConfigured } from '@/lib/adSlots'
import { siteNoindex } from '@/lib/siteIndexing'

/* ── Brand faces ──────────────────────────────────────────────────────────
   Three voices, and no fourth: GG Titling is the loud lettering (WordArt, the
   numbers), Zupiter the capitals on tape, GG Text everything one reads.
   The redesign was drawn with two commercial fonts that may not be published
   with the code. GG Titling and GG Text stand in for them: open-licence faces
   cut to the same size and line by scripts/fonts/gg-faces.py. The variables
   keep the names the stylesheets were written with. Space Mono is for small
   print and Space Grotesk the fallback.
   ─────────────────────────────────────────────────────────────────────────── */
const titling = localFont({
  src: '../public/gg/fonts/GGTitling-Regular.woff2',
  variable: '--font-palamecia',
  display: 'swap',
})
const text = localFont({
  src: '../public/gg/fonts/GGText-Regular.woff2',
  variable: '--font-pakenham',
  display: 'swap',
})
const zupiter = localFont({
  src: '../public/gg/fonts/Zupiter.otf',
  variable: '--font-zupiter',
  display: 'swap',
})

const spaceGrotesk = Space_Grotesk({ subsets: ['latin', 'latin-ext'], variable: '--font-space-grotesk', display: 'swap', preload: false })
const spaceMono = Space_Mono({ subsets: ['latin', 'latin-ext'], weight: ['400', '700'], variable: '--font-space-mono', display: 'swap', preload: false })

/* ── Purchasable shop fonts ───────────────────────────────────────────────
   These back lib/shopFonts.ts. They used to arrive through a blocking
   <link> to fonts.googleapis.com, which the `font-src 'self'` CSP in
   next.config.ts forbids; next/font self-hosts them at build time instead.
   Not preloaded: each shows on a few names at most, and the browser fetches a
   face when some text on the screen uses it.
   ─────────────────────────────────────────────────────────────────────────── */
const rajdhani = Rajdhani({ subsets: ['latin', 'latin-ext'], weight: ['400', '600', '700'], variable: '--font-shop-rajdhani', display: 'swap', preload: false })
const orbitron = Orbitron({ subsets: ['latin'], variable: '--font-shop-orbitron', display: 'swap', preload: false })
const crimsonPro = Crimson_Pro({ subsets: ['latin', 'latin-ext'], variable: '--font-shop-crimson', display: 'swap', preload: false })
const exo2 = Exo_2({ subsets: ['latin', 'latin-ext'], variable: '--font-shop-exo2', display: 'swap', preload: false })
const cinzel = Cinzel({ subsets: ['latin', 'latin-ext'], variable: '--font-shop-cinzel', display: 'swap', preload: false })
const shareTechMono = Share_Tech_Mono({ subsets: ['latin'], weight: '400', variable: '--font-shop-sharetech', display: 'swap', preload: false })
const playfair = Playfair_Display({ subsets: ['latin', 'latin-ext'], variable: '--font-shop-playfair', display: 'swap', preload: false })
const nunito = Nunito({ subsets: ['latin', 'latin-ext'], variable: '--font-shop-nunito', display: 'swap', preload: false })
const bebas = Bebas_Neue({ subsets: ['latin', 'latin-ext'], weight: '400', variable: '--font-shop-bebas', display: 'swap', preload: false })
const dancing = Dancing_Script({ subsets: ['latin', 'latin-ext'], variable: '--font-shop-dancing', display: 'swap', preload: false })
const firaCode = Fira_Code({ subsets: ['latin', 'latin-ext'], variable: '--font-shop-fira', display: 'swap', preload: false })

const fontVars = [
  titling, text, zupiter,
  spaceGrotesk, spaceMono,
  rajdhani, orbitron, crimsonPro, exo2, cinzel, shareTechMono,
  playfair, nunito, bebas, dancing, firaCode,
]
  .map((f) => f.variable)
  .concat(SEASON_FONT_VARIABLES)
  .join(' ')

/* `viewportFit: 'cover'` lets the wall run under the notch and the home bar;
   useLayout() keeps everything else clear of them. The browser's own bar takes
   the colour the wall has at the top. */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#3a0f86',
}

// Origin comes from NEXT_PUBLIC_SITE_URL so a preview build does not emit
// production OpenGraph URLs. See lib/siteUrl.ts.
const SITE_URL = SITE_URL_ENV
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
        url: SHARE_IMAGE,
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
    images: [SHARE_IMAGE],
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

/**
 * What every page has: the fonts, the settings a player made in this browser, the sound, and the message strip.
 * Who is playing and the island on top come one level down, from <AppShell> in each route group's layout.
 */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The phone and the computer have two different layouts, so the first HTML has to guess which one to draw.
  const side = guessLayout(await headers())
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
        {/* The size of the layout in this window, for the same reason. */}
        <script dangerouslySetInnerHTML={{ __html: ZOOM_BOOT_SCRIPT }} />
      </head>
      <body>
        <StickerDefs />
        {/* Keyboard users land here first: one Tab, one Enter, past the island and the dock.
            Every page has one <main id="tresc" tabIndex={-1}>. */}
        <a
          href="#tresc"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[9999] focus:border-[3px] focus:border-[#141118] focus:bg-[#ffd02e] focus:px-4 focus:py-2 focus:text-[14px] focus:font-bold focus:text-[#141118] focus:no-underline"
        >
          Przejdź do treści
        </a>
        <AccessibilityProvider>
          <LayoutGuess side={side}>
            {children}
            <SayHost />
            <SoundRoot />
            <CookieConsent />
          </LayoutGuess>
        </AccessibilityProvider>
      </body>
    </html>
  )
}
