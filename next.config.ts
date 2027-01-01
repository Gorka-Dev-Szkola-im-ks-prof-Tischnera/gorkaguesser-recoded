import type { NextConfig } from 'next'

/*
 * Google ad serving needs an explicit allowance in BOTH script-src and
 * frame-src. Without them the browser refuses the adsbygoogle.js tag that
 * app/layout.tsx loads, every <ins class="adsbygoogle"> stays empty, and the
 * only symptom is a CSP violation in the console — the page looks fine and no
 * ad has ever rendered.
 *
 *   pagead2.googlesyndication.com   the loader tag itself
 *   partner.googleadservices.com    the ad-request pipeline it pulls in
 *   tpc.googlesyndication.com       creative frames (and some scripts)
 *   adservice.google.com            consent / ad-serving handshake
 *   googleads.g.doubleclick.net     the frame a served creative renders in
 */
const GOOGLE_ADS_SCRIPT = [
  'https://pagead2.googlesyndication.com',
  'https://partner.googleadservices.com',
  'https://tpc.googlesyndication.com',
  'https://adservice.google.com',
  'https://www.googletagservices.com',
].join(' ')

const GOOGLE_ADS_FRAME = [
  'https://googleads.g.doubleclick.net',
  'https://tpc.googlesyndication.com',
  'https://www.google.com',
].join(' ')

const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com ${GOOGLE_ADS_SCRIPT}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  "connect-src 'self' wss: https:",
  `frame-src https://challenges.cloudflare.com ${GOOGLE_ADS_FRAME}`,
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
].join('; ')

const securityHeaders = [
  { key: 'Content-Security-Policy', value: CSP },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
]

const nextConfig: NextConfig = {
  experimental: {
    serverComponentsHmrCache: true,
    serverActions: {
      bodySizeLimit: '5mb',
    },
  },
  turbopack: {
    root: __dirname,
  },
  async redirects() {
    return [
      {
        source: '/discord',
        destination: 'https://discord.gg/EeStgVSB4R',
        permanent: false,
      },
      {
        source: '/register/referal/:code',
        destination: '/register/referral/:code',
        permanent: true,
      },
      {
        // GorkaAPI shows our logo above its sign-in form and loads it from here.
        source: '/gg/assets/logo.png',
        destination: '/gg/r/brand/logo.png',
        permanent: false,
      },
      {
        // The link picture before January 2027: messages sent then still ask for it.
        source: '/opengraph/gg-og.jpg',
        destination: '/opengraph/gg-og-2027.jpg',
        permanent: false,
      },
      {
        // "Warunki korzystania" was a second, shorter copy of the regulamin.
        // The two are one page now; old links and search results follow
        // this 308, and a #fragment survives the hop (see the anchors at the
        // top of app/(public)/(site)/regulamin/page.tsx).
        source: '/terms',
        destination: '/regulamin',
        permanent: true,
      },
      // The countdown site (countdown/) served the break under Polish paths.
      // Links to it from Discord, search results and bookmarks land on the
      // game's own pages. Temporary (307), not 308, on purpose: the countdown
      // Caddyfile redirects the other way (/privacy -> /prywatnosc, /contact ->
      // /kontakt, /changelog -> /nowosci), so a browser that cached a permanent
      // hop in this direction would loop between the two the next time the
      // countdown is up.
      // /jak-grac, /tryby, /faq and /o-nas need no entry: the game has pages
      // there under the same names.
      {
        source: '/prywatnosc',
        destination: '/privacy',
        permanent: false,
      },
      {
        source: '/kontakt',
        destination: '/contact',
        permanent: false,
      },
      {
        source: '/nowosci',
        destination: '/changelog',
        permanent: false,
      },
      {
        source: '/o-grze',
        destination: '/',
        permanent: false,
      },
      // The coin drop page. The QR on the printed coins points at /earn, which
      // the countdown sends to /monety; once the game is back, the code box on
      // /earn is where the coins pay out, so /monety leads there.
      {
        source: '/monety',
        destination: '/earn',
        permanent: false,
      },
      // Inviting lives on the friends page since 3.1.
      {
        source: '/referrals',
        destination: '/znajomi?tab=zapros',
        permanent: false,
      },
    ]
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
      {
        // Prevent Cloudflare Polish / any CDN from recompressing panorama images
        source: '/panoramas/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, no-transform' },
        ],
      },
      {
        source: '/maps/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, no-transform' },
        ],
      },
    ]
  },
}

export default nextConfig
