import { ImageResponse } from 'next/og'
import { prisma } from '@/lib/prisma'
import { OgCard, OG_SIZE, OG_CONTENT_TYPE, ogFonts } from '@/lib/og/card'

/**
 * The link preview for a versus invite.
 *
 * This is the card the whole `/versus/` proxy change exists for: before it, the
 * route was auth-gated, so every unfurler followed a 307 to /login and previewed
 * the generic site card instead of the room.
 *
 * Rendered per request rather than pre-built: an unfurl is a handful of requests
 * per share, and pre-rendering with sharp would fight the deliberate
 * `sharp.concurrency(1)` in server.ts.
 */
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE
export const alt = 'Zaproszenie do gry w GórkaGuesser'

const STATUS_LABEL: Record<string, string> = {
  waiting: 'Czeka na graczy',
  playing: 'Gra trwa',
  finished: 'Zakończony',
}

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const room = await prisma.room.findUnique({
    where: { code: code.toUpperCase() },
    select: { code: true, status: true, currentPlayers: true, maxPlayers: true, gamemode: true },
  })

  if (!room) {
    return new ImageResponse(
      (
        <OgCard
          eyebrow="Pokój nie istnieje"
          title="Ten link wygasł"
          subtitle="Pokój został zamknięty albo kod jest nieprawidłowy."
          accent="#FF3D9A"
        />
      ),
      { ...size, fonts: ogFonts() },
    )
  }

  return new ImageResponse(
    (
      <OgCard
        eyebrow="Zaproszenie"
        title={`Pokój ${room.code}`}
        subtitle="Zgadnij, gdzie w Górce zrobiono zdjęcie. Kto bliżej, ten wygrywa."
        stats={[
          { label: 'Gracze', value: `${room.currentPlayers}/${room.maxPlayers}`, tone: 'lime' },
          { label: 'Status', value: STATUS_LABEL[room.status] ?? room.status, tone: 'yellow' },
        ]}
      />
    ),
    { ...size, fonts: ogFonts() },
  )
}
