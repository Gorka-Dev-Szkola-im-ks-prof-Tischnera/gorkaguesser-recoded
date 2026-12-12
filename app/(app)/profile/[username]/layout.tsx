import type { Metadata } from 'next'
import { cache } from 'react'
import { prisma } from '@/lib/prisma'
import { sitePageMetadata } from '@/components/site/metadata'
import { ProfileSeedProvider, type ProfileSeed } from '@/features/profile/ProfileSeed'

/**
 * Metadata for a public player profile. The page itself is a client
 * component (it cannot export metadata), so the title and canonical live in
 * this pass-through layout.
 *
 * One small read on the indexed `username` column. The picture comes from the
 * sibling `opengraph-image.tsx`, hence `ownImage`. A banned account is treated
 * exactly like a missing one, as the card does, so a shared link cannot be
 * used to confirm a ban; neither is worth indexing.
 */
function decodeUsername(raw: string): string {
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

/** One read per request, shared by the metadata and the layout below. */
const loadProfileHead = cache(async (username: string) => {
  // Postgres rejects a NUL byte in a text parameter; no username has one.
  if (!username || username.length > 64 || /[\u0000-\u001f]/.test(username)) return null
  return prisma.user.findUnique({
    where: { username },
    select: { username: true, displayName: true, level: true, totalScore: true, wins: true, isBanned: true },
  })
})

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const username = decodeUsername((await params).username)
  const user = await loadProfileHead(username)

  if (!user || user.isBanned) {
    return sitePageMetadata({
      title: 'Nie ma takiego gracza',
      description: 'Ten profil nie istnieje albo zmienił nazwę.',
      path: `/profile/${encodeURIComponent(username)}`,
      noindex: true,
      ownImage: true,
    })
  }

  const name = user.displayName?.trim() || user.username
  return sitePageMetadata({
    title: name,
    description: `${name} (@${user.username}) gra w GórkaGuesser: poziom ${user.level}, wyniki, kolekcja i statystyki versus.`,
    path: `/profile/${encodeURIComponent(user.username)}`,
    ownImage: true,
  })
}

/**
 * The header the server can draw before the browser loads the full profile:
 * the page renders it as its loading state, so the first HTML (and a
 * crawler) gets the h1, the @handle and the level. A missing or banned
 * account gets no seed; proxy.ts already answers those with a real 404.
 */
export default async function PublicProfileLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ username: string }>
}) {
  const username = decodeUsername((await params).username)
  const user = await loadProfileHead(username).catch(() => null)
  const seed: ProfileSeed | null = user && !user.isBanned
    ? {
        username: user.username,
        name: user.displayName?.trim() || user.username,
        level: user.level,
        totalScore: user.totalScore,
        wins: user.wins,
      }
    : null
  return <ProfileSeedProvider seed={seed}>{children}</ProfileSeedProvider>
}
