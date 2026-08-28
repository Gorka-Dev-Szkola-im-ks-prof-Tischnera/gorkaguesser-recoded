import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/siteUrl'

/**
 * Crawler guidance.
 *
 * There was none at all before, which mattered little while almost everything
 * was auth-gated. Opening `/versus/<code>` for link previews adds crawlable
 * surface, so it is worth being explicit about what is worth indexing and what
 * is a per-user or per-room dead end.
 *
 * Nothing here is a security boundary — `proxy.ts` is. This only stops well-
 * behaved crawlers wasting requests on pages that 307 to /login anyway.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/admin',
          '/home',
          '/game',
          '/queue',
          '/earn',
          '/level-rewards',
          '/referrals',
          '/banned',
          '/verify-required',
          '/confirm-email',
          '/reset-password',
          '/forgot-password',
          // Invite links are public so they can unfurl, but a room code is
          // ephemeral — the room is gone within the hour and the URL 404s.
          '/versus/',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
