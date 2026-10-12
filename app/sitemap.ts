import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/siteUrl'

/**
 * The pages worth indexing.
 *
 * Deliberately a static list rather than a database query. The only dynamic
 * candidates are player profiles, and enumerating every account into a public
 * sitemap would turn the user table into a crawlable directory — profiles stay
 * reachable and shareable, just not advertised.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date()

  const entries: Array<{
    path: string
    priority: number
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']
  }> = [
    { path: '/', priority: 1, changeFrequency: 'weekly' },
    { path: '/guest-game', priority: 0.9, changeFrequency: 'monthly' },
    // Public on purpose — see the note in proxy.ts. It is also the most useful
    // thing on the site to somebody who has never heard of the game.
    { path: '/lern-map', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/leaderboard', priority: 0.8, changeFrequency: 'daily' },
    { path: '/shop', priority: 0.7, changeFrequency: 'daily' },
    { path: '/search', priority: 0.4, changeFrequency: 'monthly' },
    { path: '/changelog', priority: 0.5, changeFrequency: 'weekly' },
    { path: '/branding', priority: 0.4, changeFrequency: 'monthly' },
    { path: '/regulamin', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/terms', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/privacy', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/cookies', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/dostepnosc', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/login', priority: 0.4, changeFrequency: 'yearly' },
    { path: '/register', priority: 0.5, changeFrequency: 'yearly' },
  ]

  return entries.map(({ path, priority, changeFrequency }) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  }))
}
