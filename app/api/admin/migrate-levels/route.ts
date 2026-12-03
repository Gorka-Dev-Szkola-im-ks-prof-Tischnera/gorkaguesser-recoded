import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { handleLevelUp } from '@/lib/levelUtils'
import { COINS_PER_SCORE_POINT, XP_PER_COIN } from '@/lib/constants'

export async function POST() {
  // Roles re-read from the database: the JWT flags stay set for up to 30 days
  // after a demotion.
  const session = await requireAdmin()
  if (!session) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const users = await prisma.user.findMany({
      select: { id: true, totalScore: true },
    })

    let updated = 0
    for (const user of users) {
      const estimatedTotalXp = Math.floor(user.totalScore * COINS_PER_SCORE_POINT * XP_PER_COIN)
      const { newLevel, newXP } = handleLevelUp(1, 0, estimatedTotalXp)
      await prisma.user.update({
        where: { id: user.id },
        data: { level: newLevel, experience: newXP },
      })
      updated++
    }

    return NextResponse.json({ updated, message: `Migrated ${updated} users to new XP formula.` })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
