import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { calculateRoundScore } from '@/lib/scoreUtils'
import { panoramaImageUrl } from '@/lib/panoramaToken'

const schema = z.object({
  sessionId: z.number().int().positive(),
  roundNumber: z.number().int().min(1).max(10),
  guessedX: z.number().finite(),
  guessedY: z.number().finite(),
  guessedFloor: z.number().int().min(1).max(5),
  timeTakenMs: z.number().int().nonnegative().optional(),
  skipped: z.boolean().optional(),
})

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const { sessionId, roundNumber, guessedX, guessedY, guessedFloor, timeTakenMs, skipped } = parsed.data

    // Load game session and verify ownership
    const gameSession = await prisma.gameSession.findUnique({
      where: { id: sessionId },
      include: { rounds: true },
    })

    if (!gameSession || gameSession.userId !== parseInt(session.user.id)) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }
    if (gameSession.status !== 'active') {
      return NextResponse.json({ error: 'Session already completed' }, { status: 409 })
    }

    // Check this round hasn't already been answered
    const existingRound = gameSession.rounds.find((r) => r.roundNumber === roundNumber)
    if (existingRound) {
      return NextResponse.json({ error: 'Round already submitted' }, { status: 409 })
    }
    // Rounds are answered strictly in order. The client only ever advances
    // after a successful guess, so this costs a real player nothing, and it
    // keeps `isLastRound` and the server round clock honest.
    if (roundNumber !== gameSession.rounds.length + 1) {
      return NextResponse.json({ error: 'Invalid round number' }, { status: 409 })
    }

    // Get the panorama for this round (server-side — client never has coordinates)
    const panoramaIds: number[] = JSON.parse(gameSession.panoramaIds)
    const panoramaId = panoramaIds[roundNumber - 1]
    if (!panoramaId) {
      return NextResponse.json({ error: 'Invalid round number' }, { status: 400 })
    }

    const panorama = await prisma.panorama.findUnique({ where: { id: panoramaId } })
    if (!panorama) return NextResponse.json({ error: 'Panorama not found' }, { status: 404 })

    let score = 0, distance: number | null = null, wrongFloor = false

    if (!skipped) {
      const validFloors: number[] = JSON.parse(panorama.validFloors || '[]')
      const modifiers: string[] = JSON.parse(gameSession.modifiers || '[]')
      const tighterGuess = modifiers.includes('tighter_guess')
      const result = calculateRoundScore(guessedFloor, guessedX, guessedY, panorama.floor, panorama.x, panorama.y, validFloors, tighterGuess)
      score = result.score
      distance = result.distance === Infinity ? null : result.distance
      wrongFloor = result.wrongFloor
    }

    // The server's own round clock, from when this round was handed out (the
    // previous guess's response, or the start of the session) to now. It runs
    // through the result screen and the image load, so it can only ever be
    // longer than the real thinking time. lib/antiBot.ts reads it.
    const handedOutAt = gameSession.rounds.reduce(
      (latest, r) => (r.completedAt > latest ? r.completedAt : latest),
      gameSession.createdAt,
    )
    const serverElapsedMs = Math.max(0, Date.now() - handedOutAt.getTime())

    // Persist round. The check above ran on a stale read, so parallel requests
    // for the same round all pass it; the unique (sessionId, roundNumber) index
    // is what lets exactly one of them in. The rest get P2002 below.
    try {
    await prisma.gameRound.create({
      data: {
        sessionId,
        panoramaId,
        roundNumber,
        guessedX,
        guessedY,
        guessedFloor,
        score,
        distance,
        wrongFloor,
        timeTakenMs: timeTakenMs ?? null,
        serverElapsedMs,
      },
    })
    } catch (err) {
      if (err instanceof Error && (err as { code?: string }).code === 'P2002') {
        return NextResponse.json({ error: 'Round already submitted' }, { status: 409 })
      }
      throw err
    }

    const isLastRound = roundNumber === panoramaIds.length

    // The next round's image, as an opaque reference — no id, no file path, so
    // it cannot be matched against an Eksploruj pin (lib/panoramaToken.ts).
    let nextPanorama: { imageUrl: string; roundNumber: number } | null = null
    if (!isLastRound) {
      const nextId = panoramaIds[roundNumber]
      const next = await prisma.panorama.findUnique({
        where: { id: nextId },
        select: { id: true },
      })
      if (next) {
        nextPanorama = { imageUrl: panoramaImageUrl(next.id), roundNumber: roundNumber + 1 }
      }
    }

    return NextResponse.json({
      score,
      distance: distance !== null ? Math.round(distance) : null,
      wrongFloor,
      skipped: skipped ?? false,
      correctX: panorama.x,
      correctY: panorama.y,
      correctFloor: panorama.floor,
      correctBuilding: panorama.building,
      correctName: panorama.name,
      isLastRound,
      nextPanorama,
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
