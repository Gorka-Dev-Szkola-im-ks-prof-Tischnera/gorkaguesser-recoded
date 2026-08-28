/**
 * Daily chest economics.
 *
 * The daily chest replaced a flat coin payout (`/api/rewards/daily`, now gone).
 * Two daily claims competed for the same habit slot, and a variable reward is a
 * far better hook than a fixed 50 coins — but only if the change is not a
 * stealth nerf. These are the numbers the old reward paid, carried over intact:
 *
 *   - base coins scaled by the streak, +5% per day, capped at +50%
 *   - 10 gems every fifth day of the streak
 *
 * On top of that the chest also drops XP and, occasionally, gems from the wood
 * drop table (coin EV ≈ 96). At a maxed streak the daily is therefore worth
 * roughly twice the old one. That is a deliberate, bounded buff for a feature
 * whose whole job is to get people back tomorrow — and it is bounded because
 * the daily chest is pinned to the WOOD tier.
 *
 * It is pinned on purpose. Upgrading the tier with the streak reads well, but
 * silver's coin EV is 301 and gold's is 613 against an old daily of 50–75 — a
 * free gold chest every day would be serious inflation. Tier progression is a
 * tunable, not a default.
 */

export const DAILY_STREAK_BONUS_PER_DAY = 5
export const DAILY_STREAK_BONUS_CAP_PCT = 50
export const DAILY_GEM_MILESTONE = 5
export const DAILY_MILESTONE_GEMS = 10

/** Percentage bonus applied to coin and XP drops for a given streak. */
export function dailyStreakBonusPct(streak: number): number {
  if (streak <= 0) return 0
  return Math.min(DAILY_STREAK_BONUS_CAP_PCT, Math.min(streak, 10) * DAILY_STREAK_BONUS_PER_DAY)
}

/** Every fifth day of the streak pays a gem milestone. */
export function isGemMilestone(streak: number): boolean {
  return streak > 0 && streak % DAILY_GEM_MILESTONE === 0
}
