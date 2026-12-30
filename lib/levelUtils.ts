import { XP_BASE, XP_MULTIPLIER } from './constants'

/*
 * Player levels.
 *
 * XP comes from coins, and coins from score (lib/scoreUtils.ts):
 *   coins = score * COINS_PER_SCORE_POINT (0.1), XP = coins * XP_PER_COIN (1.0)
 * before modifier and boost multipliers, so a 2,500-point solo game is worth
 * about 250 XP.
 *
 * `User.experience` is the XP inside the current level, not a total. Going from
 * level L to L+1 costs xpForLevel(L) = XP_BASE * 1.07^(L-1), so level 1 needs
 * 100 XP and each level after needs 7% more.
 *
 * The level belongs to the season: a new one starts everybody from level 1 and
 * 0 XP (lib/seasonRoll.ts). The battle pass does not read it, it has its own
 * points and its own curve (lib/seasonPass.ts).
 */

/** XP needed to go from `level` to `level + 1`. */
export function xpForLevel(level: number): number {
  return Math.floor(XP_BASE * Math.pow(XP_MULTIPLIER, level - 1))
}

/**
 * Add XP and roll over as many level-ups as it pays for. Returns the new
 * level, the XP left inside it, and how many levels were gained (callers use
 * that for level-up notifications and rewards). MAX_LEVEL only guards against
 * an endless loop on absurd input.
 */
export function handleLevelUp(currentLevel: number, currentXP: number, gainedXP: number): {
  newLevel: number
  newXP: number
  levelsGained: number
} {
  let level = currentLevel
  let xp = currentXP + gainedXP
  let levelsGained = 0

  const MAX_LEVEL = 10_000
  while (level < MAX_LEVEL) {
    const needed = xpForLevel(level)
    if (needed <= 0 || xp < needed) break
    xp -= needed
    level++
    levelsGained++
  }

  return { newLevel: level, newXP: xp, levelsGained }
}

export function xpProgress(level: number, experience: number): { current: number; needed: number; pct: number } {
  const needed = xpForLevel(level)
  const pct = Math.min(100, Math.round((experience / needed) * 100))
  return { current: experience, needed, pct }
}
