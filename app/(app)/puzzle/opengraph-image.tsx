import { ImageResponse } from 'next/og'
import { auth } from '@/lib/auth'
import { plural } from '@/lib/mapCoverage'
import { prisma } from '@/lib/prisma'
import { displayStreak, STREAK_SELECT } from '@/lib/streak'
import { OgCard, OG_SIZE, OG_CONTENT_TYPE, ogFonts } from '@/lib/og/card'

/**
 * "Zobacz moje puzzle!": the share card for the daily jigsaw.
 *
 * Personalised to whoever is signed in when the card is generated, and generic
 * for anyone else. That is the honest behaviour for a route that has no user in
 * its path: it cannot become a way to read a stranger's stats by URL, and the
 * person sharing sees their own numbers when they check the preview.
 *
 * A per-user permalink would need a route like /u/<name>/puzzle; the public
 * profile card already fills that role.
 */
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE
export const alt = 'Codzienne puzzle w GórkaGuesser'

const nf = new Intl.NumberFormat('pl-PL')

export default async function Image() {
  const session = await auth()

  if (!session?.user?.id) {
    return new ImageResponse(
      (
        <OgCard
          eyebrow="Codzienne puzzle"
          title="Zobacz moje puzzle!"
          subtitle="Ułóż zdjęcie z korytarza i zgadnij, gdzie je zrobiono. Nowe każdego dnia."
          accent="#8FD41F"
        />
      ),
      { ...size, fonts: ogFonts() },
    )
  }

  const userId = Number(session.user.id)
  const [user, solvedToday] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { displayName: true, username: true, puzzlesSolved: true, ...STREAK_SELECT },
    }),
    prisma.puzzleAttempt.findFirst({
      where: { userId, solved: true },
      orderBy: { settledAt: 'desc' },
      select: { totalMs: true },
    }),
  ])

  if (!user) {
    return new ImageResponse(
      <OgCard eyebrow="Codzienne puzzle" title="Zobacz moje puzzle!" accent="#8FD41F" />,
      { ...size, fonts: ogFonts() },
    )
  }

  const best = solvedToday?.totalMs
  const seconds = best != null ? `${(best / 1000).toFixed(1)} s` : '-'
  const streak = displayStreak(user)

  return new ImageResponse(
    (
      <OgCard
        eyebrow="Codzienne puzzle"
        title="Zobacz moje puzzle!"
        subtitle={`${user.displayName || user.username} układa korytarze Górki. A ty?`}
        accent="#8FD41F"
        stats={[
          { label: 'Ułożone', value: nf.format(user.puzzlesSolved), tone: 'lime' },
          { label: 'Seria', value: `${streak} ${plural(streak, 'dzień', 'dni', 'dni')}`, tone: 'yellow' },
          { label: 'Ostatni czas', value: seconds, tone: 'purple' },
        ]}
      />
    ),
    { ...size, fonts: ogFonts() },
  )
}
