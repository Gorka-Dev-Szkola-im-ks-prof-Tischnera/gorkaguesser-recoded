import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ROUNDS_PER_GAME } from '@/lib/constants'

export async function GET() {
  try {
    const all = (await prisma.panorama.findMany({
      where: { isActive: true },
      select: { id: true, x: true, y: true },
    })).filter(p => !(p.x === 0 && p.y === 0))
    if (!all.length) return NextResponse.json({ error: 'No panoramas available' }, { status: 503 })

    // Fisher-Yates shuffle
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[all[i], all[j]] = [all[j], all[i]]
    }
    const selected = all.slice(0, ROUNDS_PER_GAME)
    const panoramaIds = selected.map((p) => p.id)

    const guestSession = await prisma.guestSession.create({
      data: { panoramaIds: JSON.stringify(panoramaIds), roundCount: selected.length },
    })

    const first = await prisma.panorama.findUnique({
      where: { id: panoramaIds[0] },
      select: { id: true, panoramaPath: true },
    })
    if (!first) return NextResponse.json({ error: 'Panorama not found' }, { status: 500 })

    return NextResponse.json({
      sessionId: guestSession.id,
      totalRounds: selected.length,
      firstPanorama: { id: first.id, panoramaPath: first.panoramaPath, roundNumber: 1 },
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
