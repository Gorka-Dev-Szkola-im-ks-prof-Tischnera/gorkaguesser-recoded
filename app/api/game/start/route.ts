import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ROUNDS_PER_GAME } from '@/lib/constants'
import { calcModifierCost } from '@/lib/gameSettings'

const VALID_MODIFIERS = ['pixelated','grayscale','fog_of_war','cropped_view','zoomed_in','mirror','inverted'] as const

const schema = z.object({
  mode:      z.enum(['solo', 'versus']).default('solo'),
  rounds:    z.number().int().min(1).max(10).default(ROUNDS_PER_GAME),
  gamemode:  z.enum(['standard','no_move','no_zoom','no_move_no_zoom']).default('standard'),
  modifiers: z.array(z.enum(VALID_MODIFIERS)).default([]),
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

    const { mode, rounds, gamemode, modifiers } = parsed.data
    const userId = parseInt(session.user.id)

    // Deduct modifier coin cost upfront
    const coinCost = calcModifierCost(modifiers as any[], rounds)
    if (coinCost > 0) {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { coins: true } })
      if (!user || user.coins < coinCost) {
        return NextResponse.json({ error: 'Za mało monet' }, { status: 402 })
      }
      await prisma.user.update({ where: { id: userId }, data: { coins: { decrement: coinCost } } })
    }

    const panoramas = (await prisma.panorama.findMany({ where: { isActive: true } }))
      .filter(p => !(p.x === 0 && p.y === 0))
    if (panoramas.length === 0) {
      if (coinCost > 0) {
        await prisma.user.update({ where: { id: userId }, data: { coins: { increment: coinCost } } })
      }
      return NextResponse.json({ error: 'Brak dostępnych panoram' }, { status: 422 })
    }

    const seed = Date.now()
    const shuffled = shuffleArray(panoramas, seed)
    const selected = shuffled.slice(0, Math.min(rounds, shuffled.length))
    const panoramaIds = selected.map((p) => p.id)

    const gameSession = await prisma.gameSession.create({
      data: {
        userId,
        mode,
        gamemode,
        modifiers: JSON.stringify(modifiers),
        panoramaIds: JSON.stringify(panoramaIds),
        roundCount: selected.length,
      },
    })

    return NextResponse.json({
      sessionId: gameSession.id,
      totalRounds: selected.length,
      coinCostDeducted: coinCost,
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
