import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const MAX_MULTIPLIER_PER_DAY = 3

const schema = z.object({
  gameId: z.string().min(1),
  gameType: z.enum(['solo', 'versus']),
  baseCoins: z.number().int().min(0),
  baseGems: z.number().int().min(0),
})

function todayStartUTC() {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  return d
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  const body = schema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })
  const { gameId, baseCoins, baseGems } = body.data

  const todayStart = todayStartUTC()
  const todayRows = await prisma.adReward.findMany({
    where: { userId, type: 'multiplier', awardedAt: { gte: todayStart } },
  })

  if (todayRows.length >= MAX_MULTIPLIER_PER_DAY) {
    return NextResponse.json({ error: 'DAILY_LIMIT_REACHED' }, { status: 409 })
  }

  const alreadyApplied = await prisma.adReward.findFirst({
    where: { userId, type: 'multiplier', gameRef: gameId },
  })
  if (alreadyApplied) {
    return NextResponse.json({ error: 'ALREADY_APPLIED' }, { status: 400 })
  }

  const bonusCoins = Math.floor(baseCoins * 0.5)
  const bonusGems = Math.floor(baseGems * 0.5)

  const [, updatedUser] = await prisma.$transaction([
    prisma.adReward.create({
      data: { userId, type: 'multiplier', tier: todayRows.length + 1, gameRef: gameId },
    }),
    prisma.user.update({
      where: { id: userId },
      data: {
        ...(bonusCoins > 0 ? { coins: { increment: bonusCoins } } : {}),
        ...(bonusGems > 0 ? { gems: { increment: bonusGems } } : {}),
      },
      select: { coins: true, gems: true },
    }),
  ])

  return NextResponse.json({
    success: true,
    bonusCoins,
    bonusGems,
    newBalance: { coins: updatedUser.coins, gems: updatedUser.gems },
  })
}
