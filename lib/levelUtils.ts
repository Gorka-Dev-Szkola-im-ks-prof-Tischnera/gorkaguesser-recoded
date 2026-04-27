import { XP_BASE, XP_MULTIPLIER } from './constants'

export function xpForLevel(level: number): number {
  return Math.floor(XP_BASE * Math.pow(XP_MULTIPLIER, level - 1))
}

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
