import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000
const WEEKLY_COINS = 200
const WEEKLY_GEMS = 10

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const user = await prisma.user.findUnique({
    where: { id: parseInt(session.user.id) },
    select: { lastWeeklyClaimedAt: true },
  })
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const now = Date.now()
  const last = user.lastWeeklyClaimedAt?.getTime() ?? 0
  const available = !user.lastWeeklyClaimedAt || (now - last) >= COOLDOWN_MS
  const nextAvailableAt = user.lastWeeklyClaimedAt
    ? new Date(last + COOLDOWN_MS).toISOString()
    : null

  return NextResponse.json({ available, nextAvailableAt, coins: WEEKLY_COINS, gems: WEEKLY_GEMS })
}

export async function POST() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const user = await prisma.user.findUnique({
    where: { id: parseInt(session.user.id) },
    select: { lastWeeklyClaimedAt: true, isBanned: true },
  })
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (user.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })

  const now = Date.now()
  const last = user.lastWeeklyClaimedAt?.getTime() ?? 0

  if (user.lastWeeklyClaimedAt && (now - last) < COOLDOWN_MS) {
    return NextResponse.json({ error: 'Nagroda już odebrana. Wróć za tydzień.' }, { status: 409 })
  }

  // Use updateMany with a WHERE guard so concurrent requests cannot both grant the reward
  const cooldownStart = new Date(Date.now() - COOLDOWN_MS)
  const result = await prisma.user.updateMany({
    where: {
      id: parseInt(session.user.id),
      OR: [
        { lastWeeklyClaimedAt: null },
        { lastWeeklyClaimedAt: { lt: cooldownStart } },
      ],
    },
    data: {
      coins: { increment: WEEKLY_COINS },
      gems: { increment: WEEKLY_GEMS },
      lastWeeklyClaimedAt: new Date(),
    },
  })

  if (result.count === 0) {
    return NextResponse.json({ error: 'Nagroda już odebrana. Wróć za tydzień.' }, { status: 409 })
  }

  return NextResponse.json({ coinsAwarded: WEEKLY_COINS, gemsAwarded: WEEKLY_GEMS })
}
