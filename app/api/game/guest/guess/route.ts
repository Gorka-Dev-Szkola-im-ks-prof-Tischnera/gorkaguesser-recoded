import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { calculateRoundScore } from '@/lib/scoreUtils'
import { buildingOf } from '@/lib/constants'
import { parseValidFloors } from '@/lib/validFloors'
import { panoramaImageUrl } from '@/lib/panoramaToken'

const schema = z.object({
  sessionId: z.number().int().positive(),
  sessionToken: z.string().min(16).max(64),
  roundNumber: z.number().int().min(1).max(10),
  guessedX: z.number().finite(),
  guessedY: z.number().finite(),
  guessedFloor: z.number().int().min(1).max(5),
  guessedBuilding: z.enum(['WF-1', 'WF-2']).default('WF-1'),
  skipped: z.boolean().optional(),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const { sessionId, sessionToken, roundNumber, guessedX, guessedY, guessedFloor, guessedBuilding, skipped } = parsed.data

    const guestSession = await prisma.guestSession.findUnique({ where: { id: sessionId } })
    // The token, not the sequential id, is what grants access to a session.
    if (!guestSession || !guestSession.token || guestSession.token !== sessionToken) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    let panoramaIds: number[]
    try {
      const parsed = JSON.parse(guestSession.panoramaIds)
      if (!Array.isArray(parsed)) throw new Error('not an array')
      panoramaIds = parsed
    } catch {
      return NextResponse.json({ error: 'Invalid session data' }, { status: 400 })
    }
    const panoramaId = panoramaIds[roundNumber - 1]
    if (!panoramaId) return NextResponse.json({ error: 'Invalid round number' }, { status: 400 })

    // Each round is answered once and in order. The counter moves with a
    // conditional write, so parallel requests for the same round cannot all
    // pass: only the one that flips answeredRounds gets the answer back.
    // Without this the route was a stateless oracle for the whole pool.
    const claimed = await prisma.guestSession.updateMany({
      where: { id: sessionId, answeredRounds: roundNumber - 1 },
      data: { answeredRounds: roundNumber },
    })
    if (claimed.count !== 1) {
      return NextResponse.json({ error: 'Round already submitted' }, { status: 409 })
    }

    // Correct coordinates fetched server-side — never sent to the client before this point
    const panorama = await prisma.panorama.findUnique({ where: { id: panoramaId } })
    if (!panorama) return NextResponse.json({ error: 'Panorama not found' }, { status: 404 })

    let score = 0, wrongFloor = false
    let distance: number | null = null
    if (!skipped) {
      const r = calculateRoundScore(
        { building: guessedBuilding, floor: guessedFloor, x: guessedX, y: guessedY },
        { building: buildingOf(panorama.building), floor: panorama.floor, x: panorama.x, y: panorama.y },
        parseValidFloors(panorama.validFloors),
      )
      score = r.score; wrongFloor = r.wrongFloor
      distance = r.distance === Infinity ? null : r.distance
    }

    const isLastRound = roundNumber === panoramaIds.length

    let nextPanorama: { imageUrl: string; roundNumber: number } | null = null
    if (!isLastRound) {
      const next = await prisma.panorama.findUnique({
        where: { id: panoramaIds[roundNumber] },
        select: { id: true },
      })
      if (next) nextPanorama = { imageUrl: panoramaImageUrl(next.id), roundNumber: roundNumber + 1 }
    }

    return NextResponse.json({
      score,
      distance: distance !== null ? Math.round(distance) : null,
      wrongFloor,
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
