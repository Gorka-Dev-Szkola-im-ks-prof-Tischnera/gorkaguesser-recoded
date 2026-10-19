import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ROUNDS_PER_GAME } from '@/lib/constants'
import { panoramaImageUrl } from '@/lib/panoramaToken'
import { recordAccountSignals } from '@/lib/accountSignals'

const VALID_MODIFIERS = ['pixelated','grayscale','fog_of_war','cropped_view','zoomed_in','mirror','inverted','tighter_guess'] as const

const schema = z.object({
  mode:        z.enum(['solo', 'versus']).default('solo'),
  rounds:      z.number().int().min(1).max(10).default(ROUNDS_PER_GAME),
  gamemode:    z.enum(['standard','no_move','no_zoom','no_move_no_zoom']).default('standard'),
  modifiers:   z.array(z.enum(VALID_MODIFIERS)).default([]),
  timePerRound: z.number().int().min(0).max(300).default(0),
})

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const { mode, rounds, gamemode, modifiers, timePerRound } = parsed.data
    const userId = parseInt(session.user.id)

    const caller = await prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } })
    if (caller?.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })

    // Alt-spotting bookkeeping (hashed address + device cookie). Never blocks.
    await recordAccountSignals(userId, request.headers)

    // Use DB-level random sampling instead of loading the full table into memory
    const selected = await prisma.$queryRaw<{ id: number }[]>`
      SELECT id FROM "Panorama"
      WHERE "isActive" = true AND NOT (x = 0 AND y = 0)
      ORDER BY RANDOM()
      LIMIT ${rounds}
    `
    if (selected.length === 0) {
      return NextResponse.json({ error: 'Brak dostępnych panoram' }, { status: 422 })
    }
    const panoramaIds = selected.map((p) => p.id)

    const gameSession = await prisma.gameSession.create({
      data: {
        userId,
        mode,
        gamemode,
        modifiers: JSON.stringify(modifiers),
        panoramaIds: JSON.stringify(panoramaIds),
        roundCount: selected.length,
        timePerRound,
      },
    })

    return NextResponse.json({
      sessionId: gameSession.id,
      totalRounds: selected.length,
      // No id and no file path: both used to be readable from the network tab
      // and both name a pin in Eksploruj, which publishes exact coordinates.
      // See lib/panoramaToken.ts.
      firstPanorama: {
        imageUrl: panoramaImageUrl(selected[0].id),
        roundNumber: 1,
      },
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
