import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { AD_BREAK_MS, AD_PAYOUTS } from '@/lib/adPayouts'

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

  const body = schema.safeParse(await req.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })
  const { type, tier } = body.data

  const caller = await prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } })
  if (caller?.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })

  const coinsAwarded = type === 'coins' ? AD_PAYOUTS.coins[tier - 1] : 0
  const gemsAwarded = type === 'gems' ? AD_PAYOUTS.gems[tier - 1] : 0

  type TxError = { code: string; cooldownEndsAt?: string }

  const updatedUser = await prisma.$transaction(async (tx) => {
    // Serialise claims per user. Without the row lock, parallel requests all
    // counted the same "today" rows under Read Committed and each one passed
    // the tier check, going past the daily cap.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`

    const todayStart = todayStartUTC()
    const todayRows = await tx.adReward.findMany({
      where: { userId, type, awardedAt: { gte: todayStart } },
      orderBy: { awardedAt: 'asc' },
    })
    const tiersClaimed = todayRows.length

    if (tiersClaimed >= 3) throw Object.assign(new Error('DAILY_CAP_REACHED'), { code: 'DAILY_CAP_REACHED' })
    if (tier !== tiersClaimed + 1) throw Object.assign(new Error('INVALID_TIER'), { code: 'INVALID_TIER' })

    if (tier > 1) {
      const lastRow = todayRows[todayRows.length - 1]
      const cooldownEndsAt = new Date(lastRow.awardedAt.getTime() + AD_BREAK_MS)
      if (cooldownEndsAt > new Date()) {
        throw Object.assign(new Error('COOLDOWN_ACTIVE'), { code: 'COOLDOWN_ACTIVE', cooldownEndsAt: cooldownEndsAt.toISOString() })
      }
    }

    // A non-null gameRef makes the (userId, type, gameRef) unique index cap
    // each (day, tier) at one row even if the lock above is ever removed.
    // (Postgres never compares NULLs, so the old NULL gameRef did nothing.)
    const gameRef = `${todayStart.toISOString().slice(0, 10)}:${tier}`
    await tx.adReward.create({ data: { userId, type, tier, gameRef } })
    return tx.user.update({
      where: { id: userId },
      // Counted apart too: currency from ads does not buy the GorkaCoin (lib/spend.ts).
      data: {
        ...(coinsAwarded > 0 ? { coins: { increment: coinsAwarded }, adCoins: { increment: coinsAwarded } } : {}),
        ...(gemsAwarded > 0 ? { gems: { increment: gemsAwarded }, adGems: { increment: gemsAwarded } } : {}),
      },
      select: { coins: true, gems: true },
    })
  }).catch((err: Error & TxError) => {
    if (err.code === 'DAILY_CAP_REACHED') return { _err: 'DAILY_CAP_REACHED', status: 400 } as const
    if (err.code === 'INVALID_TIER') return { _err: 'INVALID_TIER', status: 400 } as const
    if (err.code === 'COOLDOWN_ACTIVE') return { _err: 'COOLDOWN_ACTIVE', status: 409, cooldownEndsAt: err.cooldownEndsAt } as const
    if (err.code === 'P2002') return { _err: 'ALREADY_CLAIMED', status: 409 } as const
    throw err
  })

  if ('_err' in updatedUser) {
    const { _err, status, ...extra } = updatedUser
    return NextResponse.json({ error: _err, ...extra }, { status })
  }

  return NextResponse.json({
    success: true,
    coinsAwarded,
    gemsAwarded,
    newBalance: { coins: updatedUser.coins, gems: updatedUser.gems },
  })
}
