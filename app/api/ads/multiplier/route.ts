import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const MAX_MULTIPLIER_PER_DAY = 3

// Canonical form only. The session was looked up with parseInt while the
// duplicate check and the unique index compared the raw string, so '12',
// '012' and '12x' were three different games that all paid out for game 12.
const schema = z.object({
  gameId: z.union([
    z.string().regex(/^[1-9]\d{0,9}$/),
    z.number().int().positive(),
  ]).transform(Number).pipe(z.int32().positive()),
  gameType: z.enum(['solo', 'versus']),
})

function todayStartUTC() {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  return d
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  const body = schema.safeParse(await req.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })
  const { gameId } = body.data

  const caller = await prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } })
  if (caller?.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })

  // Look up the completed session to get server-authoritative reward values
  const sessionId = gameId
  if (!Number.isSafeInteger(sessionId)) return NextResponse.json({ error: 'INVALID_SESSION' }, { status: 400 })
  const gameRef = String(sessionId)

  const gameSession = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    select: { userId: true, status: true, coinsEarned: true, gemsEarned: true },
  })
  if (!gameSession || gameSession.userId !== userId || gameSession.status !== 'completed') {
    return NextResponse.json({ error: 'INVALID_SESSION' }, { status: 400 })
  }

  // Use server-stored earnings, never trust client-supplied amounts
  const bonusCoins = Math.floor(gameSession.coinsEarned * 0.5)
  const bonusGems = Math.floor(gameSession.gemsEarned * 0.5)

  type TxError = { code?: string }
  const result = await prisma.$transaction(async (tx) => {
    // The daily count used to be read outside the write, so parallel requests
    // all saw a count under the cap. Locking the user row serialises them.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`

    const todayRows = await tx.adReward.findMany({
      where: { userId, type: 'multiplier', awardedAt: { gte: todayStartUTC() } },
    })
    if (todayRows.length >= MAX_MULTIPLIER_PER_DAY) {
      throw Object.assign(new Error('DAILY_LIMIT_REACHED'), { code: 'DAILY_LIMIT_REACHED' })
    }

    const alreadyApplied = await tx.adReward.findFirst({
      where: { userId, type: 'multiplier', gameRef },
    })
    if (alreadyApplied) throw Object.assign(new Error('ALREADY_APPLIED'), { code: 'ALREADY_APPLIED' })

    await tx.adReward.create({
      data: { userId, type: 'multiplier', tier: todayRows.length + 1, gameRef },
    })
    return tx.user.update({
      where: { id: userId },
      // Counted apart too: currency from ads does not buy the GorkaCoin (lib/spend.ts).
      data: {
        ...(bonusCoins > 0 ? { coins: { increment: bonusCoins }, adCoins: { increment: bonusCoins } } : {}),
        ...(bonusGems > 0 ? { gems: { increment: bonusGems }, adGems: { increment: bonusGems } } : {}),
      },
      select: { coins: true, gems: true },
    })
  }).catch((err: Error & TxError) => {
    if (err.code === 'DAILY_LIMIT_REACHED') return { _err: 'DAILY_LIMIT_REACHED', status: 409 } as const
    // P2002: the unique (userId, type, gameRef) index caught a duplicate.
    if (err.code === 'ALREADY_APPLIED' || err.code === 'P2002') return { _err: 'ALREADY_APPLIED', status: 400 } as const
    throw err
  })

  if ('_err' in result) {
    return NextResponse.json({ error: result._err }, { status: result.status })
  }
  const updatedUser = result

  return NextResponse.json({
    success: true,
    bonusCoins,
    bonusGems,
    newBalance: { coins: updatedUser.coins, gems: updatedUser.gems },
  })
}
