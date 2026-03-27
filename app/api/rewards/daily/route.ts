import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const BASE_COINS = 50
const STREAK_BONUS_PER_DAY = 5
const STREAK_BONUS_CAP_PCT = 50
const RESET_WINDOW_MS = 48 * 60 * 60 * 1000
const COOLDOWN_MS = 24 * 60 * 60 * 1000
const GEM_MILESTONE = 5
const GEM_BONUS = 10

function computeBonus(streak: number) {
  return Math.min(STREAK_BONUS_CAP_PCT, Math.min(streak, 10) * STREAK_BONUS_PER_DAY)
}

function computeGems(streak: number) {
  return streak % GEM_MILESTONE === 0 ? GEM_BONUS : 0
}

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const user = await prisma.user.findUnique({
    where: { id: parseInt(session.user.id) },
    select: { lastDailyClaimedAt: true, dailyStreak: true },
  })
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const now = Date.now()
  const last = user.lastDailyClaimedAt?.getTime() ?? 0
  const gap = now - last
  const available = !user.lastDailyClaimedAt || gap >= COOLDOWN_MS
  const nextAvailableAt = user.lastDailyClaimedAt
    ? new Date(last + COOLDOWN_MS).toISOString()
    : null

  // Would-be streak for display (don't mutate DB)
  let displayStreak = user.dailyStreak
  if (user.lastDailyClaimedAt && gap > RESET_WINDOW_MS) displayStreak = 0

  const wouldBeStreak = displayStreak + (available ? 1 : 0)
  const bonusPct = computeBonus(wouldBeStreak)
  const totalCoins = Math.round(BASE_COINS * (1 + bonusPct / 100))
  const gemsOnClaim = computeGems(wouldBeStreak)

  return NextResponse.json({
    available,
    streak: displayStreak,
    bonusPct,
    baseCoins: BASE_COINS,
    totalCoins,
    gemsOnClaim,
    nextAvailableAt,
  })
}

export async function POST() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const user = await prisma.user.findUnique({
    where: { id: parseInt(session.user.id) },
    select: { lastDailyClaimedAt: true, dailyStreak: true },
  })
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const now = Date.now()
  const last = user.lastDailyClaimedAt?.getTime() ?? 0
  const gap = now - last

  if (user.lastDailyClaimedAt && gap < COOLDOWN_MS) {
    return NextResponse.json({ error: 'Nagroda już odebrana. Wróć później.' }, { status: 409 })
  }

  let newStreak: number
  if (!user.lastDailyClaimedAt) {
    newStreak = 1
  } else if (gap <= RESET_WINDOW_MS) {
    newStreak = user.dailyStreak + 1
  } else {
    newStreak = 1
  }

  const bonusPct = computeBonus(newStreak)
  const totalCoins = Math.round(BASE_COINS * (1 + bonusPct / 100))
  const gemsAwarded = computeGems(newStreak)

  await prisma.user.update({
    where: { id: parseInt(session.user.id) },
    data: {
      coins: { increment: totalCoins },
      ...(gemsAwarded > 0 ? { gems: { increment: gemsAwarded } } : {}),
      lastDailyClaimedAt: new Date(),
      dailyStreak: newStreak,
    },
  })

  return NextResponse.json({ coinsAwarded: totalCoins, gemsAwarded, newStreak, bonusPct })
}
