import { NextRequest, NextResponse } from 'next/server'
import { randomBytes } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { ROUNDS_PER_GAME } from '@/lib/constants'
import { panoramaImageUrl } from '@/lib/panoramaToken'
import { createRateLimitStore, checkRateLimit, clientIp } from '@/lib/rateLimit'

const guestRateMap = createRateLimitStore()
const GUEST_LIMIT = 10
const GUEST_WINDOW_MS = 60 * 1000

function checkGuestRate(ip: string): boolean {
  return checkRateLimit(guestRateMap, ip, GUEST_LIMIT, GUEST_WINDOW_MS)
}

export async function GET(request: NextRequest) {
  const ip = clientIp(request.headers)
  if (!checkGuestRate(ip)) {
    return NextResponse.json({ error: 'Za dużo żądań. Poczekaj chwilę.' }, { status: 429 })
  }

  try {
    // DB-level random sampling — avoids loading the full table into memory
    const selected = await prisma.$queryRaw<{ id: number }[]>`
      SELECT id FROM "Panorama"
      WHERE "isActive" = true AND NOT (x = 0 AND y = 0)
      ORDER BY RANDOM()
      LIMIT ${ROUNDS_PER_GAME}
    `
    if (!selected.length) return NextResponse.json({ error: 'No panoramas available' }, { status: 503 })

    const panoramaIds = selected.map((p) => p.id)

    // The numeric id is sequential, so it is not what authorises a guess: the
    // random token is. Without it anyone could replay guesses against every
    // guest session ever started and harvest the answers.
    const token = randomBytes(24).toString('base64url')
    const guestSession = await prisma.guestSession.create({
      data: { panoramaIds: JSON.stringify(panoramaIds), roundCount: selected.length, token },
    })

    return NextResponse.json({
      sessionId: guestSession.id,
      sessionToken: token,
      totalRounds: selected.length,
      // Opaque reference, same as the signed-in game — see lib/panoramaToken.ts.
      firstPanorama: { imageUrl: panoramaImageUrl(selected[0].id), roundNumber: 1 },
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
