import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ROUNDS_PER_GAME } from '@/lib/constants'

export async function GET() {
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
