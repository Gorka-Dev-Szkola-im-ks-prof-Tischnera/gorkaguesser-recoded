import { cache } from 'react'
import { auth } from '@/lib/auth'
import { loadPlayerCards, NO_COSMETICS } from '@/lib/cosmetics'
import { displayStreak } from '@/lib/streak'
import { prisma } from '@/lib/prisma'
import { currentSeasonSafe } from '@/lib/season'
import type { ShellData } from '@/lib/shellTypes'

export type { ShellData, ShellPlayer } from '@/lib/shellTypes'

const GUEST = {
  coins: 0, gems: 0, level: 1, experience: 0, streak: 0,
  xpBoostEndsAt: null, xpBoostMultiplier: 1, coinsBoostEndsAt: null, coinsBoostMultiplier: 1,
  isAuthenticated: false, pinEffect: null,
}

/** Days an unconfirmed address may still play before /verify-required closes the door (proxy.ts). */
const GRACE_DAYS = 3

/**
 * Everything the frame of a screen shows: the player on the island, their purse and level, what they wear, the season.
 * Every route group's layout calls it once and hands it to <AppShell>; a page may call it again for free (React's cache, one request).
 * A guest gets `player: null` and zeros.
 */
export const loadShell = cache(async (): Promise<ShellData> => {
  const now = new Date()
  const [session, season] = await Promise.all([auth(), currentSeasonSafe()])
  const live = season ? { key: season.key, name: season.name, label: season.label, endsAt: season.endsAt?.toISOString() ?? null } : null
  const id = session?.user?.id ? parseInt(session.user.id) : NaN
  const guest: ShellData = { seed: { ...GUEST, serverNow: now.getTime() }, player: null, season: live }
  if (!Number.isInteger(id)) return guest

  const [user, cards] = await Promise.all([
    prisma.user.findUnique({
      where: { id },
      select: {
        id: true, username: true, displayName: true, avatarUrl: true, email: true, isAdmin: true, isModerator: true,
        coins: true, gems: true, level: true, experience: true, createdAt: true, emailVerified: true,
        dailyStreak: true, streakLastDay: true, streakBest: true, lastDailyClaimedAt: true,
        xpBoostActiveUntil: true, xpBoostMultiplier: true, coinsBoostActiveUntil: true, coinsBoostMultiplier: true,
        gorkaApiLink: { select: { id: true } },
        clanMembership: { select: { clan: { select: { slug: true, name: true } } } },
        _count: { select: { notifications: { where: { read: false } } } },
      },
    }),
    // One query through lib/cosmetics.ts, the loader every other list uses, so the island never disagrees with them.
    loadPlayerCards([id]),
  ])
  // A deleted account with a session that has not run out yet.
  if (!user) return guest

  const cosmetics = cards.get(id)?.cosmetics ?? NO_COSMETICS
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  return {
    seed: {
      coins: user.coins,
      gems: user.gems,
      level: user.level,
      experience: user.experience,
      // As it should be SHOWN: the column is only reset the next time the player does something, so a run that broke
      // three days ago still reads 30 in it.
      streak: displayStreak(user, now),
      xpBoostEndsAt: user.xpBoostActiveUntil?.getTime() ?? null,
      xpBoostMultiplier: user.xpBoostMultiplier,
      coinsBoostEndsAt: user.coinsBoostActiveUntil?.getTime() ?? null,
      coinsBoostMultiplier: user.coinsBoostMultiplier,
      isAuthenticated: true,
      pinEffect: cosmetics.pinEffect,
      serverNow: now.getTime(),
    },
    player: {
      id: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      avatarUrl: user.avatarUrl,
      email: user.email,
      cosmetics,
      isAdmin: user.isAdmin,
      isModerator: user.isModerator,
      unread: user._count.notifications,
      verifyDaysLeft: user.emailVerified ? null : Math.max(0, GRACE_DAYS - Math.floor((now.getTime() - user.createdAt.getTime()) / 86_400_000)),
      schoolAccount: !!user.gorkaApiLink,
      clan: user.clanMembership?.clan ?? null,
      dailyReady: !user.lastDailyClaimedAt || user.lastDailyClaimedAt.getTime() < midnight,
      createdAt: user.createdAt.toISOString(),
    },
    season: live,
  }
})
