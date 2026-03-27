import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ROUNDS_PER_GAME } from '@/lib/constants'

const schema = z.object({
  mode: z.enum(['solo', 'versus']).default('solo'),
})

function shuffleArray<T>(arr: T[], seed: number): T[] {
  const a = [...arr]
  let s = seed
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) & 0xffffffff
    const j = Math.abs(s) % (i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const panoramas = await prisma.panorama.findMany({ where: { isActive: true } })
    if (panoramas.length === 0) {
      return NextResponse.json({ error: 'Brak dostępnych panoram' }, { status: 422 })
    }

    const seed = Date.now()
    const shuffled = shuffleArray(panoramas, seed)
    const selected = shuffled.slice(0, Math.min(ROUNDS_PER_GAME, shuffled.length))
    const panoramaIds = selected.map((p) => p.id)

    const gameSession = await prisma.gameSession.create({
      data: {
        userId: parseInt(session.user.id),
        mode: parsed.data.mode,
        panoramaIds: JSON.stringify(panoramaIds),
        roundCount: selected.length,
      },
    })

    return NextResponse.json({
      sessionId: gameSession.id,
      totalRounds: selected.length,
      firstPanorama: {
        id: selected[0].id,
        panoramaPath: selected[0].panoramaPath,
        roundNumber: 1,
      },
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
