'use client'

import { say } from './say'
import { money } from '../Island'

const many = (n: number, one: string, few: string, lots: string) => (n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : lots)

/** "150 monet, 5 gemów, 80 XP" */
export function rewardWords({ coins, gems, xp, item }: { coins?: number; gems?: number; xp?: number; item?: string }): string {
  return [
    item,
    coins ? `${money(coins)} ${many(coins, 'moneta', 'monety', 'monet')}` : '',
    gems ? `${money(gems)} ${many(gems, 'gem', 'gemy', 'gemów')}` : '',
    xp ? `${money(xp)} XP` : '',
  ].filter(Boolean).join(', ')
}

/** Something came in: "Odebrane: 150 monet, 5 gemów". The purse on the island jingles by itself, so the strip keeps quiet. */
export function sayReward(what: string, reward: { coins?: number; gems?: number; xp?: number; item?: string }) {
  const words = rewardWords(reward)
  return say(words ? `${what}: ${words}` : what, { sound: reward.coins || reward.gems ? null : 'claim' })
}
