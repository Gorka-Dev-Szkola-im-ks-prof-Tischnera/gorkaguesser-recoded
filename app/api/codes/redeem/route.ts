import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const schema = z.object({
  code: z.string().min(1).max(16),
})

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  const body = schema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })

  const normalizedCode = body.data.code.trim().toUpperCase()

  const redeemCode = await prisma.redeemCode.findUnique({
    where: { code: normalizedCode },
    include: { redemptions: { select: { userId: true } } },
  })

  if (!redeemCode || !redeemCode.isActive) {
    return NextResponse.json({ error: 'INVALID_CODE' }, { status: 404 })
  }

  if (redeemCode.expiresAt && redeemCode.expiresAt < new Date()) {
    return NextResponse.json({ error: 'CODE_EXPIRED' }, { status: 410 })
  }

  if (redeemCode.type === 'one_time' && redeemCode.redemptions.length >= 1) {
    return NextResponse.json({ error: 'ALREADY_USED' }, { status: 409 })
  }

  if (redeemCode.redemptions.some((r) => r.userId === userId)) {
    return NextResponse.json({ error: 'ALREADY_REDEEMED' }, { status: 409 })
  }

  const { coins, gems } = redeemCode
  const isOneTime = redeemCode.type === 'one_time'

  const updatedUser = await prisma.$transaction(async (tx) => {
    await tx.codeRedemption.create({ data: { codeId: redeemCode.id, userId } })
    if (isOneTime) {
      await tx.redeemCode.update({ where: { id: redeemCode.id }, data: { isActive: false } })
    }
    return tx.user.update({
      where: { id: userId },
      data: {
        ...(coins > 0 ? { coins: { increment: coins } } : {}),
        ...(gems > 0 ? { gems: { increment: gems } } : {}),
      },
      select: { coins: true, gems: true },
    })
  })

  return NextResponse.json({
    success: true,
    coinsAwarded: coins,
    gemsAwarded: gems,
    newBalance: { coins: updatedUser.coins, gems: updatedUser.gems },
  })
}
