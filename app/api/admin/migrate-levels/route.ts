import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { handleLevelUp } from '@/lib/levelUtils'
import { COINS_PER_SCORE_POINT, XP_PER_COIN } from '@/lib/constants'

export async function POST() {
  const session = await auth()
  if (!session?.user?.isAdmin) {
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
