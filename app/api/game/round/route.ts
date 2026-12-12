import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { panoramaImageUrl } from '@/lib/panoramaToken'

/*
 * POST /api/game/round: hand out the next solo round's panorama.
 *
 * Called when the player leaves a round's result screen. Handing the image out
 * here, rather than in the previous guess's response, is what lets the server
 * measure a round from the moment the player could first see it: the clock in
 * /api/game/guess starts at `GameSession.roundHandedOutAt`, and time spent
 * reading the previous result no longer eats into the next round's limit.
 *
 * Idempotent per round. The stamp is only written when it is older than the
 * last answered round, so calling this twice for the same round returns a
 * fresh image URL but never restarts that round's clock (which would let a
 * player study the image and then reset the timer).
 */

const schema = z.object({
  sessionId: z.number().int().positive(),
})

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const parsed = schema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })
    const { sessionId } = parsed.data

    const gameSession = await prisma.gameSession.findUnique({
      where: { id: sessionId },
      select: {
        userId: true,
        status: true,
        panoramaIds: true,
        createdAt: true,
        roundHandedOutAt: true,
        rounds: { select: { completedAt: true } },
      },
    })
    if (!gameSession || gameSession.userId !== parseInt(session.user.id)) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }
    if (gameSession.status !== 'active') {
      return NextResponse.json({ error: 'Session already completed' }, { status: 409 })
    }

    const panoramaIds: number[] = JSON.parse(gameSession.panoramaIds)
    const answered = gameSession.rounds.length
    const roundNumber = answered + 1
    const panoramaId = panoramaIds[answered]
    if (!panoramaId) {
      return NextResponse.json({ error: 'No rounds left' }, { status: 409 })
    }

    // Round 1 was handed out (and stamped) by /api/game/start.
    if (answered > 0) {
      const previousDoneAt = gameSession.rounds.reduce(
        (latest, r) => (r.completedAt > latest ? r.completedAt : latest),
        gameSession.createdAt,
      )
      // One conditional UPDATE, so two parallel calls cannot both move the
      // stamp: the second one re-checks the WHERE after the first commits.
      await prisma.gameSession.updateMany({
        where: {
          id: sessionId,
          OR: [{ roundHandedOutAt: null }, { roundHandedOutAt: { lte: previousDoneAt } }],
        },
        data: { roundHandedOutAt: new Date() },
      })
    }

    return NextResponse.json({
      // Opaque, like every round image: no id and no file path, so it cannot
      // be matched against an Eksploruj pin (lib/panoramaToken.ts).
      panorama: { imageUrl: panoramaImageUrl(panoramaId), roundNumber },
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
