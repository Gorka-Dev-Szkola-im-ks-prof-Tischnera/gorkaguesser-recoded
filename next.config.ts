import type { NextConfig } from 'next'

const securityHeaders = [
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
