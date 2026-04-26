import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const REFERRAL_COINS = 50
const REFERRAL_GEMS = 10
const QUALIFY_GAMES = 10
const QUALIFY_PLAYTIME_MS = 60 * 60 * 1000 // 1 hour

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const userId = parseInt(session.user.id)

  // Ensure user has a referral code (lazy-generate for existing accounts)
  let user = await prisma.user.findUnique({
    where: { id: userId },
    select: { username: true, referralCode: true },
  })
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  if (!user.referralCode) {
    user = await prisma.user.update({
      where: { id: userId },
      data: { referralCode: user.username },
      select: { username: true, referralCode: true },
    })
  }

  const referredUsers = await prisma.user.findMany({
    where: { referredById: userId },
    select: {
      id: true,
      username: true,
      createdAt: true,
      gamesPlayed: true,
      totalPlaytimeMs: true,
      referralQualified: true,
      referralSelfRewarded: true,
      referralPartnerRewarded: true,
    },
    orderBy: { createdAt: 'desc' },
  })

  const stats = {
    referralCode: user.referralCode,
    totalReferred: referredUsers.length,
    qualified: referredUsers.filter(u => u.referralQualified).length,
    pendingClaim: referredUsers.filter(u => u.referralQualified && !u.referralPartnerRewarded).length,
    totalEarned: referredUsers.filter(u => u.referralPartnerRewarded).length * REFERRAL_COINS,
    rewardPerReferral: { coins: REFERRAL_COINS, gems: REFERRAL_GEMS },
    qualifyRequirements: { games: QUALIFY_GAMES, playtimeMs: QUALIFY_PLAYTIME_MS },
    referredUsers: referredUsers.map(u => ({
      id: u.id,
      username: u.username,
      joinedAt: u.createdAt.toISOString(),
      gamesPlayed: u.gamesPlayed,
      totalPlaytimeMs: Number(u.totalPlaytimeMs),
      qualified: u.referralQualified,
      selfRewarded: u.referralSelfRewarded,
      partnerRewarded: u.referralPartnerRewarded,
    })),
  }

  return NextResponse.json(stats)
}
