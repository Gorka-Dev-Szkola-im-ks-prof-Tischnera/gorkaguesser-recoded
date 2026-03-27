import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { coinsFromScore, xpFromCoins } from '@/lib/scoreUtils'
import { handleLevelUp } from '@/lib/levelUtils'

const schema = z.object({
  sessionId: z.number().int().positive(),
})

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const { sessionId } = parsed.data
    const userId = parseInt(session.user.id)

    const gameSession = await prisma.gameSession.findUnique({
      where: { id: sessionId },
      include: { rounds: true },
    })

    if (!gameSession || gameSession.userId !== userId) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }
    if (gameSession.status !== 'active') {
      return NextResponse.json({ error: 'Already finished' }, { status: 409 })
    }

    const totalScore = gameSession.rounds.reduce((sum, r) => sum + r.score, 0)
    const coinsEarned = coinsFromScore(totalScore)
    const xpEarned = xpFromCoins(coinsEarned)

    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    const { newLevel, newXP, levelsGained } = handleLevelUp(user.level, user.experience, xpEarned)

    await prisma.$transaction([
      prisma.gameSession.update({
        where: { id: sessionId },
        data: { status: 'completed', totalScore, coinsEarned, xpEarned, completedAt: new Date() },
      }),
      prisma.user.update({
        where: { id: userId },
        data: {
          coins: { increment: coinsEarned },
          totalScore: { increment: totalScore },
          experience: newXP,
          level: newLevel,
          gamesPlayed: { increment: 1 },
          wins: totalScore > 0 ? { increment: 1 } : undefined,
        },
      }),
    ])

    return NextResponse.json({
      totalScore,
      coinsEarned,
      xpEarned,
      newLevel,
      levelsGained,
      rounds: gameSession.rounds.map((r) => ({
        roundNumber: r.roundNumber,
        score: r.score,
        distance: r.distance,
        wrongFloor: r.wrongFloor,
      })),
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
