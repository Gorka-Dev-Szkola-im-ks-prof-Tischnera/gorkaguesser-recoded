import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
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
import { Toaster } from '@/components/ui/sonner'
import CookieConsent from '@/components/CookieConsent'
import ThemeProvider from '@/components/ThemeProvider'
import { SITE_URL as SITE_URL_ENV } from '@/lib/siteUrl'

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
  .join(' ')

export const viewport: Viewport = {
  themeColor: '#0F0A17',
}

// Origin comes from NEXT_PUBLIC_SITE_URL so a preview build does not emit
// production OpenGraph URLs. See lib/siteUrl.ts.
const SITE_URL = SITE_URL_ENV
const OG_IMAGE = '/opengraph/gg-og.jpg'
const TAGLINE =
  'Rozpoznasz miejsca w swojej szkole? Zgadnij, gdzie w Górce zrobiono to zdjęcie — solo albo w pojedynku 1v1.'

export const metadata: Metadata = {
  /* Lets every route express its OG/Twitter images as a plain absolute path. */
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'GórkaGuesser — zgadnij, gdzie w szkole zrobiono to zdjęcie',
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
        alt: 'GórkaGuesser — gra w zgadywanie miejsc w szkole',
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
  /* Icons come from app/icon.png, app/apple-icon.png and app/favicon.ico —
     Next picks those up by convention, so declaring them here as well would
     only emit duplicate <link> tags. */
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl" className={`${fontVars} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/*
          Google Consent Mode v2 — runs synchronously before AdSense so every
          ad request is stamped with the correct consent state from the start.

          Order of operations:
          1. Define window.dataLayer + gtag()
          2. Default all consent signals to 'denied' for all visitors
          3. If returning visitor already accepted → immediately update to 'granted'
             (so AdSense serves personalised ads without waiting for React to mount)
          4. If not accepted → set requestNonPersonalizedAds as an NPA fallback
          5. AdSense loads — already aware of the correct consent state
        */}
        <script dangerouslySetInnerHTML={{ __html: `window.dataLayer=window.dataLayer||[];function gtag(){window.dataLayer.push(arguments);}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});(function(){var c=localStorage.getItem('gdpr_consent');if(c==='accepted'){gtag('consent','update',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'});}else{window.adsbygoogle=window.adsbygoogle||[];window.adsbygoogle.requestNonPersonalizedAds=1;}})();` }} />
        <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1822577494437935" crossOrigin="anonymous" />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          {children}
          {/* No `richColors`: it styles each type with a five-attribute selector
            that outranks the `.cn-toast` recipe in globals.css, which owns the
            palette instead. */}
          <Toaster position="top-right" />
          <CookieConsent />
        </ThemeProvider>
      </body>
    </html>
  )
}
