import { calcGemsBoostFromRestriction, calcGemsBoostFromTime } from '@/lib/gameSettings'
import { MODE_RULES } from '@/lib/versusModes'
import type { RoomSettings } from '@/lib/versusTypes'

/**
 * Gems for one seat at the end of a versus match: one per 500 points, raised
 * by the room's restriction, its round length and the mode.
 *
 * The mode bonus is MODE_RULES[mode].gemBonus. In the team modes
 * (`class_teams`, `coop`) it goes to the winners only, so `won` matters there;
 * every other mode pays it to everyone, as `health_loss` (+25%) and
 * `best_score` (+20%) always did.
 *
 * Server-side only in practice (matchFinish.ts pays it), but pure, so the
 * lobby can show the same percentages.
 */
export function gemsFromScore(
  totalScore: number,
  settings: Pick<RoomSettings, 'gamemode' | 'restriction' | 'timePerRound'>,
  won = false,
): number {
  const base = Math.floor(totalScore / 500)
  const restrictionBoost = calcGemsBoostFromRestriction(settings.restriction)
  const timeBoost = calcGemsBoostFromTime(settings.timePerRound)
  // Summed in this order on purpose: it is the order the old inline formula
  // used, and a float sum in another order can tip a Math.ceil by one gem.
  return Math.max(0, Math.ceil(base * (1 + restrictionBoost + timeBoost + modeGemBoost(settings, won))))
}

/** The mode's share of the bonus as a fraction (0.25 = +25%). */
export function modeGemBoost(settings: Pick<RoomSettings, 'gamemode'>, won = false): number {
  const rules = MODE_RULES[settings.gamemode] ?? MODE_RULES.standard
  if (rules.gemBonusWinnersOnly && !won) return 0
  return rules.gemBonus / 100
}
