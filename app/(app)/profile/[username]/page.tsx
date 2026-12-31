import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { sitePageMetadata } from '@/components/site/metadata'
import { PlayerProfile, type ProfileSeed } from '@/features/profile/PlayerProfile'
import { loadPlayerCards, NO_COSMETICS } from '@/lib/cosmetics'
import { prisma } from '@/lib/prisma'
import { loadShell } from '@/lib/shell'

type Params = Promise<{ username: string }>

async function nickOf(params: Params): Promise<string> {
  const { username } = await params
  try {
    return decodeURIComponent(username)
  } catch {
    return username
  }
}

/** One read per request on the indexed `username`, shared by the metadata and the page. */
const loadHead = cache(async (username: string) => {
  // Postgres rejects a NUL byte in a text parameter; no nick has one.
  if (!username || username.length > 64 || /[\u0000-\u001f]/.test(username)) return null
  return prisma.user.findUnique({
    where: { username },
    select: {
      id: true, username: true, displayName: true, avatarUrl: true, level: true, createdAt: true, isAdmin: true, isModerator: true, isBanned: true,
      bannerUrl: true, bannerBlurBg: true, bannerY: true,
      gorkaApiLink: { select: { id: true } },
      clanMembership: { select: { clan: { select: { name: true } } } },
    },
  })
})

/**
 * The picture comes from the sibling `opengraph-image.tsx`, hence `ownImage`. A banned account reads exactly like a missing one, as on the
 * card, so a shared link cannot be used to confirm a ban; neither is worth indexing.
 */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const username = await nickOf(params)
  const user = await loadHead(username)
  if (!user || user.isBanned) {
    return sitePageMetadata({ title: 'Nie ma takiego gracza', description: 'Ten profil nie istnieje albo zmienił nazwę.', path: `/profile/${encodeURIComponent(username)}`, noindex: true, ownImage: true })
  }
  const name = user.displayName.trim() || user.username
  return sitePageMetadata({
    title: name,
    description: `${name} (@${user.username}) gra w GórkaGuesser: poziom ${user.level}, wyniki, kolekcja i statystyki versus.`,
    path: `/profile/${encodeURIComponent(user.username)}`,
    ownImage: true,
  })
}

/**
 * Who it is, so the first HTML has a real header in the right colours before the browser has asked for the rest. Null when the database
 * did not answer or the account is banned: the profile itself (GET /api/users/[username]) then says what the viewer may see.
 */
async function loadSeed(username: string): Promise<ProfileSeed | null> {
  const user = await loadHead(username).catch(() => null)
  if (!user || user.isBanned) return null
  const { bannerUrl, clanMembership, gorkaApiLink, createdAt } = user
  return {
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    level: user.level,
    isAdmin: user.isAdmin,
    isModerator: user.isModerator,
    cosmetics: (await loadPlayerCards([user.id])).get(user.id)?.cosmetics ?? NO_COSMETICS,
    schoolAccount: gorkaApiLink !== null,
    schoolClass: clanMembership?.clan.name ?? null,
    createdAt: createdAt.toISOString(),
    cover: bannerUrl ? { url: bannerUrl, whole: user.bannerBlurBg, y: user.bannerY } : null,
  }
}

/** /profile/<nick>. proxy.ts already answers a nick nobody has with a real 404. */
export default async function PlayerPage({ params }: { params: Params }) {
  const [username, { player }] = await Promise.all([nickOf(params), loadShell()])
  if (player?.username === username) redirect('/profile')
  return <PlayerProfile key={username} username={username} seed={await loadSeed(username)} />
}
