import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const userId = parseInt(session.user.id)
    const [user, rewards, claimed] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { level: true } }),
      prisma.levelReward.findMany({ where: { isActive: true }, orderBy: { requiredLevel: 'asc' } }),
      prisma.claimedReward.findMany({ where: { userId }, select: { rewardId: true } }),
    ])

    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    const claimedIds = new Set(claimed.map((c) => c.rewardId))
    return NextResponse.json(
      rewards.map((r) => ({
        ...r,
        claimed: claimedIds.has(r.id),
        claimable: !claimedIds.has(r.id) && user.level >= r.requiredLevel,
      })),
    )
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

const claimSchema = z.object({ rewardId: z.number().int().positive() })

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = claimSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const userId = parseInt(session.user.id)
    const [user, reward, alreadyClaimed] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.levelReward.findUnique({ where: { id: parsed.data.rewardId } }),
      prisma.claimedReward.findUnique({ where: { userId_rewardId: { userId, rewardId: parsed.data.rewardId } } }),
    ])

    if (!user || !reward) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (alreadyClaimed) return NextResponse.json({ error: 'Nagroda już odebrana' }, { status: 409 })
    if (user.level < reward.requiredLevel) return NextResponse.json({ error: 'Za niski poziom' }, { status: 403 })

    const update = reward.rewardType === 'coins'
      ? { coins: { increment: reward.rewardValue } }
      : { gems: { increment: reward.rewardValue } }

    await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data: update }),
      prisma.claimedReward.create({ data: { userId, rewardId: reward.id } }),
    ])

    return NextResponse.json({ success: true, reward: { type: reward.rewardType, value: reward.rewardValue, name: reward.name } })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
