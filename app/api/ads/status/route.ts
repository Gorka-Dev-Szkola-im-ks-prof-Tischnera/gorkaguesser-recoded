import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { AD_BREAK_MS } from '@/lib/adPayouts'

function todayStartUTC() {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  return d
}

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  const todayStart = todayStartUTC()
  const rows = await prisma.adReward.findMany({
    where: { userId, awardedAt: { gte: todayStart } },
    orderBy: { awardedAt: 'asc' },
  })

  function computeStatus(type: 'coins' | 'gems') {
    const claimed = rows.filter((r) => r.type === type)
    const tiersClaimed = claimed.length
    const lastRow = claimed[claimed.length - 1] ?? null
    const lastClaimedAt = lastRow?.awardedAt?.toISOString() ?? null

    let cooldownEndsAt: string | null = null
    if (lastRow) {
      const end = new Date(lastRow.awardedAt.getTime() + AD_BREAK_MS)
      if (end > new Date()) cooldownEndsAt = end.toISOString()
    }

    const nextTier = tiersClaimed < 3 ? tiersClaimed + 1 : null
    return { tiersClaimed, lastClaimedAt, cooldownEndsAt, nextTier }
  }

  const multiplierRows = rows.filter((r) => r.type === 'multiplier')

  return NextResponse.json({
    coins: computeStatus('coins'),
    gems: computeStatus('gems'),
    multiplier: { usedToday: multiplierRows.length },
  })
}
