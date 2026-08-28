import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

/**
 * GET /api/boost/status — the caller's currently running consumable boosts.
 *
 * SEMANTICS (must stay identical to app/api/game/finish/route.ts)
 * A boost counts as live only while `<field>ActiveUntil` is set AND strictly in
 * the future. An expired boost is NOT cleared from the row by anything in this
 * codebase — `activate` only ever writes a new expiry — so the stale timestamp
 * and the stale multiplier stay on the user forever. Every reader therefore has
 * to re-check the clock, exactly as the reward path does:
 *
 *   const factor = (activeUntil && activeUntil > now) ? multiplier : 1.0
 *
 * This route reports the same collapsed view: an expired boost comes back as
 * `{ active: false, multiplier: 1, expiresAt: null }` so no caller can
 * accidentally render a countdown that ran out hours ago.
 */

interface BoostStatus {
  active: boolean
  /** Effective factor applied to rewards right now — 1 when nothing is live. */
  multiplier: number
  /** ISO expiry while live, null otherwise. */
  expiresAt: string | null
  /** Convenience for countdown UI; 0 when nothing is live. */
  secondsLeft: number
}

function statusFor(activeUntil: Date | null, multiplier: number, now: Date): BoostStatus {
  const active = activeUntil !== null && activeUntil > now
  if (!active || !activeUntil) {
    return { active: false, multiplier: 1.0, expiresAt: null, secondsLeft: 0 }
  }
  return {
    active: true,
    multiplier,
    expiresAt: activeUntil.toISOString(),
    secondsLeft: Math.max(0, Math.ceil((activeUntil.getTime() - now.getTime()) / 1000)),
  }
}

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const userId = parseInt(session.user.id)

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        xpBoostActiveUntil: true,
        xpBoostMultiplier: true,
        coinsBoostActiveUntil: true,
        coinsBoostMultiplier: true,
      },
    })
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    const now = new Date()
    const xp = statusFor(user.xpBoostActiveUntil, user.xpBoostMultiplier, now)
    const coins = statusFor(user.coinsBoostActiveUntil, user.coinsBoostMultiplier, now)

    return NextResponse.json({
      now: now.toISOString(),
      xp,
      coins,
      /** True when at least one boost is running — cheap check for chrome. */
      anyActive: xp.active || coins.active,
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
