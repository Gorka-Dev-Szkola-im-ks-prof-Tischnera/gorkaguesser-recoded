import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { planGrant, type Granted } from '@/lib/grants'
import { STREAK_SELECT, planStreakTouch } from '@/lib/streak'
import { utcDayKey } from '@/lib/dayUtils'
import { currentSeason } from '@/lib/season'

const idParam = z.coerce.number().pipe(z.int32().positive())

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)
  const id = idParam.safeParse((await params).id)
  if (!id.success) return NextResponse.json({ error: 'Nie znaleziono zadania' }, { status: 404 })

  const userQuest = await prisma.userQuest.findUnique({
    where: { id: id.data },
    include: { quest: true },
  })

  if (!userQuest || userQuest.userId !== userId)
    return NextResponse.json({ error: 'Nie znaleziono zadania' }, { status: 404 })
  if (!userQuest.completed)
    return NextResponse.json({ error: 'Zadanie nie zostało ukończone' }, { status: 400 })
  if (userQuest.claimedAt)
    return NextResponse.json({ error: 'Nagroda już odebrana' }, { status: 400 })

  const { quest } = userQuest
  /* An achievement can have more than one row. It has no end date, the unique
     index never compares empty dates, and the lists are filled by whoever asks
     first (lib/questWindows.ts), so several tabs of a new account each add one.
     They are one quest and pay once: a claim takes all of them. */
  const sameQuest = { userId, questId: quest.id, expiresAt: userQuest.expiresAt }
  if (await prisma.userQuest.count({ where: { ...sameQuest, claimedAt: { not: null } } }))
    return NextResponse.json({ error: 'Nagroda już odebrana' }, { status: 400 })

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { isBanned: true, ...STREAK_SELECT } })
  if (user.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })

  // Claiming a quest counts as activity for the daily streak.
  const now = new Date()
  const streakPlan = planStreakTouch(user, now)
  // Quest XP is battle-pass points too (lib/grants.ts).
  const grant = planGrant(
    userId,
    { coins: quest.rewardCoins, gems: quest.rewardGems, xp: quest.rewardXp },
    await currentSeason(),
  )

  let after: Granted
  try {
    const [row] = await prisma.$transaction([
      // First, because it locks the account: claims of one player go one after the other.
      grant.op,
      // The guard: when somebody claimed it in the meantime this matches nothing,
      // throws P2025 and takes the payout above back.
      prisma.userQuest.update({
        where: { id: userQuest.id, claimedAt: null },
        data: { claimedAt: now },
      }),
      prisma.userQuest.updateMany({ where: { ...sameQuest, claimedAt: null }, data: { claimedAt: now } }),
      prisma.user.update({
        where: { id: userId },
        data: {
          dailyStreak: streakPlan.streak,
          streakLastDay: utcDayKey(now),
          streakBest: Math.max(user.streakBest, streakPlan.streak),
        },
      }),
      prisma.streakDay.createMany({
        data: [{ userId, day: utcDayKey(now), source: 'quest_claim' }],
        skipDuplicates: true,
      }),
    ])
    after = grant.read(row)
  } catch (err) {
    if (err instanceof Error && (err as { code?: string }).code === 'P2025') {
      return NextResponse.json({ error: 'Nagroda już odebrana' }, { status: 409 })
    }
    console.error('[quest claim]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }

  return NextResponse.json({
    xpEarned: quest.rewardXp,
    coinsEarned: quest.rewardCoins,
    gemsEarned: quest.rewardGems,
    levelsGained: after.levelsGained,
    newLevel: after.level,
  })
}
