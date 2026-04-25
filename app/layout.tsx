import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Toaster } from '@/components/ui/sonner'
import CookieConsent from '@/components/CookieConsent'

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' })

export const viewport: Viewport = {
  themeColor: '#7c3aed',
}

export const metadata: Metadata = {
  title: 'GórkaGuesser',
  description: 'Zgadnij gdzie w szkole zostało zrobione to zdjęcie!',
  openGraph: {
    title: 'GórkaGuesser 📍',
    description: 'Rozpoznasz miejsca w swojej szkole? Zgadnij gdzie zostało zrobione to zdjęcie!',
    url: 'https://gorkaguesser.pl',
    siteName: 'GórkaGuesser',
    images: [
      {
        url: 'https://gorkaguesser.pl/opengraph/gorkaguesser_banner_grapg.png',
        width: 774,
        height: 442,
        alt: 'GórkaGuesser – gra w zgadywanie miejsc w szkole',
      },
    ],
    locale: 'pl_PL',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GórkaGuesser 📍',
    description: 'Rozpoznasz miejsca w swojej szkole? Zgadnij gdzie zostało zrobione to zdjęcie!',
    images: ['https://gorkaguesser.pl/opengraph/gorkaguesser_banner_grapg.png'],
  },
  icons: {
    icon: [
      { url: '/logo/fav_icon.png', type: 'image/png' },
    ],
    apple: '/logo/fav_icon.png',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl" className={`${inter.variable} dark h-full antialiased`}>
      <head>
        {/* Initialize NPA before AdSense loads so first-time/rejected users never get personalized ads */}
        <script dangerouslySetInnerHTML={{ __html: `(function(){var c=localStorage.getItem('gdpr_consent');if(c!=='accepted'){window.adsbygoogle=window.adsbygoogle||[];window.adsbygoogle.requestNonPersonalizedAds=1;}})();` }} />
        <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1822577494437935" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Rajdhani:wght@400;600;700&family=Orbitron:wght@400;600;700&family=Crimson+Pro:ital,wght@0,400;0,600;1,400&family=Exo+2:wght@400;600;700&family=Cinzel:wght@400;600;700&family=Share+Tech+Mono&family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Space+Grotesk:wght@400;600;700&family=Nunito:wght@400;600;700&family=Bebas+Neue&family=Dancing+Script:wght@400;700&family=Fira+Code:wght@400;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col bg-slate-950 text-slate-50">
        {children}
        <Toaster richColors position="top-right" />
        <CookieConsent />
      </body>
    </html>
  )
}
