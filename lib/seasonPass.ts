/**
 * The battle pass ("Karnet") as plain maths: track length, the pass-point
 * curve and the season label. No database and no React, so client components,
 * seeds and the socket server can all import it. Which season is running, and
 * a player's points in it, come from lib/season.ts (server only).
 *
 * Pass points (`User.seasonXp`) are earned next to every XP award, one point
 * per XP. The account level is a different number with its own, steeper curve
 * (lib/levelUtils.ts). Both start again with every season: the roll in
 * lib/seasonRoll.ts puts the level back to 1 and the points back to 0.
 *
 * The curve: tier L to L + 1 costs PASS_XP_BASE + PASS_XP_STEP * (L - 1)
 * points, so tier 2 costs 600 (four good solo games) and tier 100 costs 2364.
 * The whole track is passXpToReach(100) = 146 718 points: about 834 a day over
 * the 25 weeks of "Plan lekcji" (2027-01-01 to 2027-06-25, 176 days), which is
 * four or five games plus the daily quests. A dedicated player finishes it; a casual
 * one gets well past the half.
 *
 * prisma/migrations/20261211003000_season_plan_lekcji carried every player's
 * 2026/2027 tier over with these same two constants: change them only together
 * with a new migration.
 */

/** Levels on the track; every one of them carries a reward. */
export const SEASON_TRACK_LENGTH = 100

/** Pass points for tier 1 to 2. */
export const PASS_XP_BASE = 600
/** Extra points each further tier costs. */
export const PASS_XP_STEP = 18

/** Points needed to go from tier `level` to `level + 1`. */
export function passXpForLevel(level: number): number {
  const l = Math.max(1, Math.floor(level))
  return PASS_XP_BASE + PASS_XP_STEP * (l - 1)
}

/** Total points from zero to reach tier `level` (tier 1 is free). */
export function passXpToReach(level: number): number {
  const n = Math.max(1, Math.min(SEASON_TRACK_LENGTH, Math.floor(level))) - 1
  return n * PASS_XP_BASE + (PASS_XP_STEP * n * (n - 1)) / 2
}

export interface PassProgress {
  /** Pass tier, 1 to SEASON_TRACK_LENGTH. */
  level: number
  /** Points inside the current tier. */
  xpInLevel: number
  /** Points the current tier costs; 0 at the top. */
  xpForNext: number
  /** 0 to 100, how far into the current tier. 100 at the top. */
  pct: number
  /** Total points this season. */
  seasonXp: number
  maxed: boolean
}

/** Pass tier and progress for a season-point total. */
export function passProgress(seasonXp: number): PassProgress {
  const total = Math.max(0, Math.floor(seasonXp))
  let level = 1
  let left = total
  while (level < SEASON_TRACK_LENGTH) {
    const cost = passXpForLevel(level)
    if (left < cost) break
    left -= cost
    level++
  }
  const maxed = level >= SEASON_TRACK_LENGTH
  const xpForNext = maxed ? 0 : passXpForLevel(level)
  return {
    level,
    xpInLevel: maxed ? 0 : left,
    xpForNext,
    pct: maxed ? 100 : Math.min(100, Math.floor((left / xpForNext) * 100)),
    seasonXp: total,
    maxed,
  }
}

/**
 * "Sezon 2026/2027" for a name that starts with a digit, "Sezon „Plan lekcji”"
 * for a word, so both read as Polish.
 */
export function seasonLabel(name: string): string {
  const n = name.trim()
  if (!n) return 'Sezon'
  return /^\d/.test(n) ? `Sezon ${n}` : `Sezon „${n}”`
}

/**
 * The season key a payout books its pass points and its season numbers under,
 * or undefined when it must not: under SEASON_PREVIEW (a test server previewing
 * another season never touches the live numbers) and when the season could not
 * be read (currentSeasonSafe() returned null).
 */
export function passPointsKey(season: { key: string; preview: boolean } | null | undefined): string | undefined {
  return season && !season.preview ? season.key : undefined
}

/** Whole days until `endsAt`, rounded up (1 on the last day, 0 once it is over); null without an end. */
export function seasonDaysLeft(endsAt: Date | string | null | undefined, now: Date = new Date()): number | null {
  if (!endsAt) return null
  const ms = new Date(endsAt).getTime() - now.getTime()
  if (!Number.isFinite(ms)) return null
  return Math.max(0, Math.ceil(ms / 86_400_000))
}
