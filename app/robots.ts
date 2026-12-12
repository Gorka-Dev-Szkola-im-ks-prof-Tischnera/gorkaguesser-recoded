import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/siteUrl'
import { siteNoindex } from '@/lib/siteIndexing'

// Read SITE_NOINDEX per request, not once at build: a test environment can
// share a build cache with production settings.
export const dynamic = 'force-dynamic'

/**
 * Crawler guidance.
 *
 * Allow everything except three kinds of URL:
 *
 *   • machine and staff surfaces: the API, the admin panel, the moderation
 *     queue. None of it is a page for a reader;
 *   • account-only screens and one-shot flows (a reset link, a ban notice).
 *     They answer a crawler with a redirect to /login or with somebody
 *     else's state, so a crawl there is wasted;
 *   • versus invite links: public so they can unfurl in a chat, but a room
 *     code is ephemeral and the URL 404s within the hour.
 *
 * Nothing here is a security boundary: `proxy.ts` is. This only stops
 * well-behaved crawlers wasting requests on dead ends. The pages that are for
 * readers are listed in the sitemap linked below.
 */
export default function robots(): MetadataRoute.Robots {
  // A test server (SITE_NOINDEX=1, lib/siteIndexing.ts) asks every crawler
  // to stay out and advertises no sitemap.
  if (siteNoindex()) {
    return { rules: [{ userAgent: '*', disallow: '/' }] }
  }
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/admin',
          '/moderate',
          // Account-only: these send a crawler to /login.
          '/game',
          '/queue',
          '/earn',
          '/level-rewards',
          '/referrals',
          '/submit-location',
          '/link/',
          '/klasy',
          '/puzzle',
          // The bare lobby and your own account page. `$` anchors the end, so
          // '/versus/<code>' invites (below) and '/profile/<nick>' public
          // cards are untouched by these two.
          '/versus$',
          '/profile$',
          // One-shot flows and per-account notices.
          '/banned',
          '/verify-required',
          '/verify-email',
          '/confirm-email',
          '/reset-password',
          '/forgot-password',
          '/gorkaapi/',
          '/versus/',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
