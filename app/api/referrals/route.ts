import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { loadPlayerCards } from '@/lib/cosmetics'

/*
 * Referral program ("Poleć znajomego"). GET: the caller's code and the people
 * who signed up with it.
 *
 * The whole flow:
 *   1. Register with /register/referral/<code>; /api/auth/register stores
 *      User.referredById. The code is the referrer's username.
 *   2. The new player qualifies after 10 finished solo games OR 1 hour of
 *      play. /api/game/finish checks that after every game and, the first
 *      time it is true, pays the NEW player 50 coins + 10 gems inside the
 *      same transaction (referralQualified + referralSelfRewarded).
 *   3. The referrer collects 50 coins + 10 gems per qualified referral with
 *      POST /api/referrals/claim, which flips referralPartnerRewarded with a
 *      conditional updateMany so each referral pays out once.
 *
 * Abuse limits: payouts wait for real play (step 2) rather than sign-up, and
 * alt accounts are flagged separately (lib/accountSignals.ts, the moderator
 * anti-cheat tab). The amounts are repeated in claim/route.ts and
 * game/finish/route.ts; keep all three in step.
 */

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

  // Name, avatar and look for each recruit's chip (one query).
  const cards = await loadPlayerCards(referredUsers.map((u) => u.id))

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
      displayName: cards.get(u.id)?.displayName ?? u.username,
      avatarUrl: cards.get(u.id)?.avatarUrl ?? null,
      cosmetics: cards.get(u.id)?.cosmetics ?? null,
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
