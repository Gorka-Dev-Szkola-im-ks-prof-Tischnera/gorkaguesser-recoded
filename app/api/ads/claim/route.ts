import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const COIN_REWARDS = [50, 100, 200]
const GEM_REWARDS = [10, 10, 20]
const COOLDOWN_MS = 10 * 60 * 1000 // 10 minutes

const schema = z.object({
  type: z.enum(['coins', 'gems']),
  tier: z.number().int().min(1).max(3),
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
  const { type, tier } = body.data

  const caller = await prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } })
  if (caller?.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })

  const todayStart = todayStartUTC()
  const todayRows = await prisma.adReward.findMany({
    where: { userId, type, awardedAt: { gte: todayStart } },
    orderBy: { awardedAt: 'asc' },
  })
  const tiersClaimed = todayRows.length

  if (tiersClaimed >= 3) {
    return NextResponse.json({ error: 'DAILY_CAP_REACHED' }, { status: 400 })
  }
  if (tier !== tiersClaimed + 1) {
    return NextResponse.json({ error: 'INVALID_TIER' }, { status: 400 })
  }

  if (tier > 1) {
    const lastRow = todayRows[todayRows.length - 1]
    const cooldownEndsAt = new Date(lastRow.awardedAt.getTime() + COOLDOWN_MS)
    if (cooldownEndsAt > new Date()) {
      return NextResponse.json(
        { error: 'COOLDOWN_ACTIVE', cooldownEndsAt: cooldownEndsAt.toISOString() },
        { status: 409 },
      )
    }
  }

  const coinsAwarded = type === 'coins' ? COIN_REWARDS[tier - 1] : 0
  const gemsAwarded = type === 'gems' ? GEM_REWARDS[tier - 1] : 0

  const [, updatedUser] = await prisma.$transaction([
    prisma.adReward.create({ data: { userId, type, tier } }),
    prisma.user.update({
      where: { id: userId },
      data: {
        ...(coinsAwarded > 0 ? { coins: { increment: coinsAwarded } } : {}),
        ...(gemsAwarded > 0 ? { gems: { increment: gemsAwarded } } : {}),
      },
      select: { coins: true, gems: true },
    }),
  ])

  return NextResponse.json({
    success: true,
    coinsAwarded,
    gemsAwarded,
    newBalance: { coins: updatedUser.coins, gems: updatedUser.gems },
  })
}
