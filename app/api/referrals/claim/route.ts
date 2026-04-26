import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const REFERRAL_COINS = 50
const REFERRAL_GEMS = 10

export async function POST() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const userId = parseInt(session.user.id)

  // Find all qualified referrals that haven't been claimed by the referrer yet
  const claimable = await prisma.user.findMany({
    where: {
      referredById: userId,
      referralQualified: true,
      referralPartnerRewarded: false,
    },
    select: { id: true },
  })

  if (claimable.length === 0) {
    return NextResponse.json({ message: 'Brak nagród do odebrania', claimed: 0 })
  }

  const coinsTotal = claimable.length * REFERRAL_COINS
  const gemsTotal = claimable.length * REFERRAL_GEMS

  // Mark all as rewarded and credit the referrer atomically
  await prisma.$transaction([
    // Mark each referred user's partner reward as claimed
    prisma.user.updateMany({
      where: { id: { in: claimable.map(u => u.id) } },
      data: { referralPartnerRewarded: true },
    }),
    // Credit the referrer
    prisma.user.update({
      where: { id: userId },
      data: {
        coins: { increment: coinsTotal },
        gems: { increment: gemsTotal },
      },
    }),
  ])

  return NextResponse.json({
    claimed: claimable.length,
    coinsEarned: coinsTotal,
    gemsEarned: gemsTotal,
  })
}
