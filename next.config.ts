import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  serverExternalPackages: ['better-sqlite3', '@prisma/adapter-better-sqlite3'],
  experimental: {
    serverComponentsHmrCache: true,
  },
  turbopack: {
    root: __dirname,
  },
}

export default nextConfig
