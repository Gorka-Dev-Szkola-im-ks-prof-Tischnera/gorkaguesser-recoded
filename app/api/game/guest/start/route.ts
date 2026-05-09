import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ROUNDS_PER_GAME } from '@/lib/constants'

const guestRateMap = new Map<string, { count: number; resetAt: number }>()
const GUEST_LIMIT = 10
const GUEST_WINDOW_MS = 60 * 1000

function checkGuestRate(ip: string): boolean {
  const now = Date.now()
  for (const [k, v] of guestRateMap) { if (v.resetAt < now) guestRateMap.delete(k) }
  const entry = guestRateMap.get(ip)
  if (!entry) { guestRateMap.set(ip, { count: 1, resetAt: now + GUEST_WINDOW_MS }); return true }
  if (entry.count >= GUEST_LIMIT) return false
  entry.count++
  return true
}

export async function GET(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for') ?? 'unknown'
  if (!checkGuestRate(ip)) {
    return NextResponse.json({ error: 'Za dużo żądań. Poczekaj chwilę.' }, { status: 429 })
  }

  try {
    // DB-level random sampling — avoids loading the full table into memory
    const selected = await prisma.$queryRaw<{ id: number; panoramaPath: string }[]>`
      SELECT id, "panoramaPath" FROM "Panorama"
      WHERE "isActive" = true AND NOT (x = 0 AND y = 0)
      ORDER BY RANDOM()
      LIMIT ${ROUNDS_PER_GAME}
    `
    if (!selected.length) return NextResponse.json({ error: 'No panoramas available' }, { status: 503 })

    const panoramaIds = selected.map((p) => p.id)

    const guestSession = await prisma.guestSession.create({
      data: { panoramaIds: JSON.stringify(panoramaIds), roundCount: selected.length },
    })

    return NextResponse.json({
      sessionId: guestSession.id,
      totalRounds: selected.length,
      firstPanorama: { id: selected[0].id, panoramaPath: selected[0].panoramaPath, roundNumber: 1 },
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
