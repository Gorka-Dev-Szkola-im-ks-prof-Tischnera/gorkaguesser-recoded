import { utcDayKey, daysBetweenUtcDays } from '@/lib/dayUtils'

/**
 * The daily streak.
 *
 * One counter, `User.dailyStreak`, deliberately reused rather than replaced:
 * the shop's `requiredDailyStreak` gates and `DailyRewardCard` already read it,
 * and a second parallel counter would drift from the first within a week.
 * `StreakDay` is the ledger behind it — one row per user per UTC day — so the
 * calendar can be drawn and a missed day can be told apart from a day nobody
 * played.
 *
 * What extends a streak: finishing a game, claiming the daily reward, claiming
 * a quest. Explicitly NOT page views and NOT `lastActiveAt` — a streak you keep
 * by opening the tab is not a streak, it is an attendance register, and it
 * makes the number meaningless.
 */

export type StreakSource = 'game' | 'versus' | 'daily_reward' | 'quest_claim' | 'puzzle' | 'freeze' | 'admin'

export interface StreakPlan {
  /** The streak after this touch. */
  streak: number
  /** True when this touch is the first activity of a new day. */
  advanced: boolean
  /** True when a gap broke the run and it restarted at 1. */
  reset: boolean
}

interface StreakUserFields {
  dailyStreak: number
  streakLastDay: string | null
  streakBest: number
}

/**
 * Work out what one act of play does to the streak. Pure: every caller
 * folds `dailyStreak`/`streakLastDay`/`streakBest` into its own single
 * `user.update` (to avoid a second write to the same row inside the same
 * transaction) and issues its own `streakDay.createMany` alongside it, so
 * this only computes the numbers — it does not touch the database itself.
 *
 * Idempotent within a day: the second game you finish today does not advance
 * anything, and callers create the `StreakDay` row with `skipDuplicates`.
 */
export function planStreakTouch(user: StreakUserFields, now: Date = new Date()): StreakPlan {
  const today = utcDayKey(now)
  const last = user.streakLastDay

  // Already counted today — nothing to do, and crucially no double increment.
  if (last === today) {
    return { streak: user.dailyStreak, advanced: false, reset: false }
  }

  const gap = last ? daysBetweenUtcDays(last, today) : null
  // Exactly one day ago continues the run. Anything else — a gap, or a clock
  // that went backwards — starts again at 1.
  const continues = gap === 1
  const streak = continues ? user.dailyStreak + 1 : 1

  return { streak, advanced: true, reset: !continues && last !== null }
}

/** The fields `planStreakTouch` needs — select exactly these. */
export const STREAK_SELECT = {
  dailyStreak: true,
  streakLastDay: true,
  streakBest: true,
} as const

/**
 * Read the streak as it should be *displayed*, which is not always what the
 * column says: a player who last played three days ago still has the old number
 * stored, and it only resets when they next do something. Showing the stale
 * value would tell them a broken streak is alive.
 */
export function displayStreak(user: StreakUserFields, now: Date = new Date()): number {
  if (!user.streakLastDay) return 0
  const gap = daysBetweenUtcDays(user.streakLastDay, utcDayKey(now))
  return gap === 0 || gap === 1 ? user.dailyStreak : 0
}
