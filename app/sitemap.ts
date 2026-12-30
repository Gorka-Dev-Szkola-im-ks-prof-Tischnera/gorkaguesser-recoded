import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/siteUrl'

/**
 * The pages worth indexing.
 *
 * Deliberately a static list rather than a database query. The only dynamic
 * candidates are player profiles, and enumerating every account into a public
 * sitemap would turn the user table into a crawlable directory: profiles stay
 * reachable and shareable, just not advertised.
 *
 * `lastModified` is a fixed date per page, the day its content last changed in
 * a way worth recrawling. It used to be `new Date()`, which told every crawler
 * on every fetch that every page had just changed, so the field carried no
 * information at all. Bump a date when you change that page's content.
 *
 * Only pages a guest can open are listed (PUBLIC_PATHS / PUBLIC_EXACT in
 * proxy.ts); a URL that answers a crawler with a redirect to /login is a
 * wasted entry. /terms is gone: it redirects to /regulamin.
 */
const PAGES: Array<{
  path: string
  /** YYYY-MM-DD, the last real content change. */
  updated: string
  priority: number
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']
}> = [
  { path: '/', updated: '2026-12-12', priority: 1, changeFrequency: 'weekly' },
  // The main menu; it has a guest version, so a visitor lands on a real screen.
  { path: '/home', updated: '2026-12-11', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/guest-game', updated: '2026-12-11', priority: 0.9, changeFrequency: 'monthly' },
  // Public on purpose (see the note in proxy.ts), and the most useful page on
  // the site to somebody who has never heard of the game.
  { path: '/lern-map', updated: '2026-10-19', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/leaderboard', updated: '2026-12-11', priority: 0.8, changeFrequency: 'daily' },
  { path: '/shop', updated: '2026-12-11', priority: 0.7, changeFrequency: 'daily' },
  { path: '/sezony', updated: '2027-01-01', priority: 0.5, changeFrequency: 'monthly' },
  // The player guides: the pages that explain the game to someone who has
  // not played it yet, so they rank right under the game itself.
  { path: '/jak-grac', updated: '2026-12-12', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/tryby', updated: '2026-12-12', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/faq', updated: '2026-12-12', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/o-nas', updated: '2026-12-12', priority: 0.5, changeFrequency: 'yearly' },
  { path: '/changelog', updated: '2026-12-11', priority: 0.5, changeFrequency: 'weekly' },
  { path: '/branding', updated: '2026-12-11', priority: 0.4, changeFrequency: 'monthly' },
  { path: '/contact', updated: '2026-12-11', priority: 0.4, changeFrequency: 'yearly' },
  { path: '/search', updated: '2026-12-11', priority: 0.3, changeFrequency: 'monthly' },
  { path: '/regulamin', updated: '2026-12-11', priority: 0.3, changeFrequency: 'yearly' },
  { path: '/privacy', updated: '2026-12-12', priority: 0.3, changeFrequency: 'yearly' },
  { path: '/cookies', updated: '2026-12-12', priority: 0.3, changeFrequency: 'yearly' },
  { path: '/dostepnosc', updated: '2026-12-11', priority: 0.3, changeFrequency: 'yearly' },
  { path: '/login', updated: '2026-12-11', priority: 0.4, changeFrequency: 'yearly' },
  { path: '/register', updated: '2026-12-11', priority: 0.5, changeFrequency: 'yearly' },
]

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map(({ path, updated, priority, changeFrequency }) => ({
    url: path === '/' ? SITE_URL : `${SITE_URL}${path}`,
    lastModified: updated,
    changeFrequency,
    priority,
  }))
}
