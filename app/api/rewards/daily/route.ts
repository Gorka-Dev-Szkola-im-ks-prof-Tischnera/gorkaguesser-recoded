import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const BASE_COINS = 50
const STREAK_BONUS_PER_DAY = 5
const STREAK_BONUS_CAP_PCT = 50
const GEM_MILESTONE = 5
const GEM_BONUS = 10

// Returns "YYYY-MM-DD" in UTC for a given Date
function utcDateStr(d: Date) {
  return d.toISOString().slice(0, 10)
}

// Next UTC midnight as ISO string
function nextMidnightUTC() {
  const d = new Date()
  d.setUTCHours(24, 0, 0, 0)
  return d.toISOString()
}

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

  const today = utcDateStr(new Date())
  const lastClaimedDay = user.lastDailyClaimedAt ? utcDateStr(user.lastDailyClaimedAt) : null
  const available = lastClaimedDay !== today

  // Streak: reset if last claim was >1 day ago (missed a day)
  let displayStreak = user.dailyStreak
  if (lastClaimedDay) {
    const yesterday = utcDateStr(new Date(Date.now() - 86400000))
    if (lastClaimedDay !== today && lastClaimedDay !== yesterday) displayStreak = 0
  }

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
    nextAvailableAt: available ? null : nextMidnightUTC(),
  })
}

export async function POST() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const user = await prisma.user.findUnique({
    where: { id: parseInt(session.user.id) },
    select: { lastDailyClaimedAt: true, dailyStreak: true, isBanned: true },
  })
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (user.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })

  const today = utcDateStr(new Date())
  const lastClaimedDay = user.lastDailyClaimedAt ? utcDateStr(user.lastDailyClaimedAt) : null

  if (lastClaimedDay === today) {
    return NextResponse.json({ error: 'Nagroda już odebrana. Wróć jutro!' }, { status: 409 })
  }

  let newStreak: number
  if (!lastClaimedDay) {
    newStreak = 1
  } else {
    const yesterday = utcDateStr(new Date(Date.now() - 86400000))
    newStreak = lastClaimedDay === yesterday ? user.dailyStreak + 1 : 1
  }

  const bonusPct = computeBonus(newStreak)
  const totalCoins = Math.round(BASE_COINS * (1 + bonusPct / 100))
  const gemsAwarded = computeGems(newStreak)

  // Use updateMany with a WHERE guard to prevent the race condition where two concurrent
  // requests both pass the lastClaimedDay === today check and both grant the reward.
  const todayStart = new Date(today + 'T00:00:00.000Z')
  const result = await prisma.user.updateMany({
    where: {
      id: parseInt(session.user.id),
      OR: [
        { lastDailyClaimedAt: null },
        { lastDailyClaimedAt: { lt: todayStart } },
      ],
    },
    data: {
      coins: { increment: totalCoins },
      ...(gemsAwarded > 0 ? { gems: { increment: gemsAwarded } } : {}),
      lastDailyClaimedAt: new Date(),
      dailyStreak: newStreak,
    },
  })

  if (result.count === 0) {
    return NextResponse.json({ error: 'Nagroda już odebrana. Wróć jutro!' }, { status: 409 })
  }

  return NextResponse.json({ coinsAwarded: totalCoins, gemsAwarded, newStreak, bonusPct })
}
