import type { NextConfig } from 'next'

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  "connect-src 'self' wss: https:",
  "frame-src https://challenges.cloudflare.com",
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
        destination: 'https://discord.gg/8ZwGyV73E8',
        permanent: false,
      },
      {
        source: '/register/referal/:code',
        destination: '/register/referral/:code',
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
