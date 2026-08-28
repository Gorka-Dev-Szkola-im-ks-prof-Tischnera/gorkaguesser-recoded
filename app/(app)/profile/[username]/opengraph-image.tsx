import { ImageResponse } from 'next/og'
import { prisma } from '@/lib/prisma'
import { displayStreak, STREAK_SELECT } from '@/lib/streak'
import { OgCard, OG_SIZE, OG_CONTENT_TYPE, ogFonts } from '@/lib/og/card'

/**
 * The link preview for a public player profile.
 *
 * A sibling `opengraph-image` file rather than `generateMetadata`, because
 * `page.tsx` in this folder is `'use client'` — you cannot export
 * `generateMetadata` from a client component, and converting the 552-line page
 * to a server wrapper just to attach a card would be a much larger change for
 * the same result. The file convention injects `og:image` for the segment on
 * its own.
 *
 * The route is already public via `PUBLIC_PREFIX = ['/profile/', …]` in
 * proxy.ts, so a crawler can reach this without a session.
 */
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE
export const alt = 'Profil gracza GórkaGuesser'

const nf = new Intl.NumberFormat('pl-PL')

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params

  const user = await prisma.user.findUnique({
    where: { username: decodeURIComponent(username) },
    select: {
      username: true,
      displayName: true,
      level: true,
      totalScore: true,
      gamesPlayed: true,
      isBanned: true,
      ...STREAK_SELECT,
    },
  })

  // A banned account is treated exactly like a missing one, so a share link
  // cannot be used to confirm that somebody was banned.
  if (!user || user.isBanned) {
    return new ImageResponse(
      (
        <OgCard
          eyebrow="Nie znaleziono"
          title="Nie ma takiego gracza"
          subtitle="Ten profil nie istnieje albo zmienił nazwę."
          accent="#FF3D9A"
        />
      ),
      { ...size, fonts: ogFonts() },
    )
  }

  const streak = displayStreak(user)

  return new ImageResponse(
    (
      <OgCard
        eyebrow="Profil gracza"
        title={user.displayName || user.username}
        subtitle="Zgadnij, gdzie w Górce zrobiono zdjęcie — solo albo w pojedynku 1v1."
        stats={[
          { label: 'Poziom', value: String(user.level), tone: 'purple' },
          { label: 'Punkty', value: nf.format(user.totalScore), tone: 'yellow' },
          { label: 'Gry', value: nf.format(user.gamesPlayed), tone: 'plain' },
          ...(streak > 0
            ? [{ label: 'Seria', value: `${streak} dni`, tone: 'lime' as const }]
            : []),
        ]}
      />
    ),
    { ...size, fonts: ogFonts() },
  )
}
