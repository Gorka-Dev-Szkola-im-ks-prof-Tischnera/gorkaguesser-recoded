import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ROUNDS_PER_GAME } from '@/lib/constants'
import { panoramaImageUrl } from '@/lib/panoramaToken'
import { recordAccountSignals } from '@/lib/accountSignals'

/*
 * Solo game, server-authoritative. Three requests, in this order:
 *
 *   1. POST /api/game/start   (this file) picks N random active panoramas,
 *      stores their ids, modifiers and timer in a GameSession row, and returns
 *      the session id plus an opaque image URL for round 1. The client never
 *      learns a panorama id, file path or coordinate (see lib/panoramaToken.ts).
 *   2. POST /api/game/guess   once per round, strictly in order. The server
 *      looks up the real location, scores it with lib/scoreUtils.ts (zero if
 *      the round's time limit plus grace has passed), stores a GameRound row,
 *      and only then reveals the answer.
 *      POST /api/game/round      when the player leaves the result screen:
 *      hands out the next round's image URL and starts that round's clock.
 *   3. POST /api/game/finish  sums the stored round scores (never a client
 *      total), applies modifier and boost multipliers, pays coins, gems and XP,
 *      advances streaks, quests and clan points in one transaction, and runs
 *      the anti-bot timing check (lib/antiBot.ts).
 *
 * The logged-out guest game uses the same idea under /api/game/guest/* but
 * pays nothing. The client side of this flow is features/game/useGameStore.ts.
 */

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
        // Round 1's panorama goes out with this response, so its clock starts
        // now. Later rounds are stamped by /api/game/round.
        roundHandedOutAt: new Date(),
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
