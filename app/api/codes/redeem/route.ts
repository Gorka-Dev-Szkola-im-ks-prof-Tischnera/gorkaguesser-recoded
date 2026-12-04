import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { createRateLimitStore, checkRateLimit, refundRateLimit } from '@/lib/rateLimit'

/*
 * Redeem a promo code for coins and gems (the code box on the /earn page).
 *
 * Codes are created in the admin panel (/api/admin/codes, /codes/generate).
 * A `one_time` code works for the first account only and is deactivated in
 * the same transaction that pays; a `permanent` code works once per account
 * (CodeRedemption is unique per code and user) until it expires or an admin
 * switches it off.
 */

// Failed redemptions per user. Generated codes are long enough not to be
// guessed, but admin-chosen permanent codes can be short words, so a script
// must not be able to sweep a dictionary from one account.
const failedRedeems = createRateLimitStore()
const FAILED_LIMIT = 10
const FAILED_WINDOW_MS = 10 * 60 * 1000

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

  // Counted up front and refunded on success, so a burst of parallel guesses
  // cannot all pass a check made before any of them was counted.
  const failKey = `u:${userId}`
  if (!checkRateLimit(failedRedeems, failKey, FAILED_LIMIT, FAILED_WINDOW_MS)) {
    return NextResponse.json({ error: 'TOO_MANY_ATTEMPTS' }, { status: 429 })
  }

  const redeemCode = await prisma.redeemCode.findUnique({
    where: { code: normalizedCode },
    include: { redemptions: { select: { userId: true } } },
  })

  // Unknown, inactive and expired all get the same answer, so a guesser cannot
  // tell "this string is a real (expired) code" from "nothing here".
  if (!redeemCode || !redeemCode.isActive || (redeemCode.expiresAt && redeemCode.expiresAt < new Date())) {
    return NextResponse.json({ error: 'INVALID_CODE' }, { status: 404 })
  }

  // A real code was named: not a guess, so it does not count as a failure.
  refundRateLimit(failedRedeems, failKey)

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
