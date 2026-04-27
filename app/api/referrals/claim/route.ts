import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const REFERRAL_COINS = 50
const REFERRAL_GEMS = 10

export async function POST() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const userId = parseInt(session.user.id)

  try {
    // Perform the claim atomically: updateMany with the same filter used for the count,
    // so concurrent requests each only claim whatever rows they actually mark.
    const result = await prisma.$transaction(async (tx) => {
      // Atomically flip referralPartnerRewarded for all eligible rows
      const updated = await tx.user.updateMany({
        where: {
          referredById: userId,
          referralQualified: true,
          referralPartnerRewarded: false,
        },
        data: { referralPartnerRewarded: true },
      })

      if (updated.count === 0) return { claimed: 0, coinsEarned: 0, gemsEarned: 0 }

      const coinsTotal = updated.count * REFERRAL_COINS
      const gemsTotal = updated.count * REFERRAL_GEMS

      await tx.user.update({
        where: { id: userId },
        data: { coins: { increment: coinsTotal }, gems: { increment: gemsTotal } },
      })

      return { claimed: updated.count, coinsEarned: coinsTotal, gemsEarned: gemsTotal }
    })

    if (result.claimed === 0) {
      return NextResponse.json({ message: 'Brak nagród do odebrania', claimed: 0 })
    }

    return NextResponse.json(result)
  } catch (err) {
    console.error('[referrals claim]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
