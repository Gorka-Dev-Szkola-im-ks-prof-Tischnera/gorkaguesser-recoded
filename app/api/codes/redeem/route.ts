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

  if (redeemCode.redemptions.some((r) => r.userId === userId)) {
    return NextResponse.json({ error: 'ALREADY_REDEEMED' }, { status: 409 })
  }

  const { coins, gems } = redeemCode
  const isOneTime = redeemCode.type === 'one_time'

  const updatedUser = await prisma.$transaction(async (tx) => {
    if (isOneTime) {
      // Atomically deactivate — if count === 0 another request already claimed it
      const claimed = await tx.redeemCode.updateMany({
        where: { id: redeemCode.id, isActive: true },
        data: { isActive: false },
      })
      if (claimed.count === 0) {
        throw Object.assign(new Error('ALREADY_USED'), { code: 'ALREADY_USED' })
      }
    }
    await tx.codeRedemption.create({ data: { codeId: redeemCode.id, userId } })
    return tx.user.update({
      where: { id: userId },
      data: {
        ...(coins > 0 ? { coins: { increment: coins } } : {}),
        ...(gems > 0 ? { gems: { increment: gems } } : {}),
      },
      select: { coins: true, gems: true },
    })
  }).catch((err: Error & { code?: string }) => {
    if (err.code === 'ALREADY_USED') return null
    throw err
  })

  if (!updatedUser) {
    return NextResponse.json({ error: 'ALREADY_USED' }, { status: 409 })
  }

  return NextResponse.json({
    success: true,
    coinsAwarded: coins,
    gemsAwarded: gems,
    newBalance: { coins: updatedUser.coins, gems: updatedUser.gems },
  })
}
