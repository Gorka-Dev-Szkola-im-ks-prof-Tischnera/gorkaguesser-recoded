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
        // "Warunki korzystania" was a second, shorter copy of the regulamin.
        // The two are one page now; old links and search results follow
        // this 308, and a #fragment survives the hop (see the anchors at the
        // top of app/(public)/(site)/regulamin/page.tsx).
        source: '/terms',
        destination: '/regulamin',
        permanent: true,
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
