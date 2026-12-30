import type { UnlockedReward } from '@/lib/apiTypes'
import type { SeasonJson } from '@/lib/season'
import type { PassProgress } from '@/lib/seasonPass'

/** The thing a level gives: the shop's own row, so `ItemArt` and the loot screens can draw it. */
export interface PassItem extends NonNullable<UnlockedReward['item']> {
  /** ShopItem.id */
  id: number
  itemType: string
  /** a chest: which one */
  chestTierKey: string | null
}

/** One level of the track. */
export interface PassReward {
  /** LevelReward.id, what POST /api/level-rewards takes */
  id: number
  level: number
  name: string
  description: string
  type: 'coins' | 'gems' | 'item'
  /** how many coins or gems */
  value: number
  item: PassItem | null
  /** how many of the thing are in the backpack */
  have: number
  /** it is being worn */
  worn: boolean
  claimed: boolean
}

export type QuestKind = 'daily' | 'weekly' | 'permanent'

export interface PassQuest {
  /** UserQuest.id, what POST /api/quests/[id]/claim takes */
  id: number
  title: string
  description: string
  kind: QuestKind
  difficulty: 'easy' | 'medium' | 'hard'
  progress: number
  goal: number
  completed: boolean
  claimed: boolean
  xp: number
  coins: number
  gems: number
}

/** Everything /level-rewards shows, from the server (loadPass). Dates are ISO strings. */
export interface PassData {
  season: SeasonJson & { daysLeft: number | null }
  /** the season after this one, when it is already planned */
  next: { label: string; startsAt: string } | null
  pass: PassProgress
  rewards: PassReward[]
  quests: PassQuest[]
  dailyResetsAt: string
  weeklyResetsAt: string
  /** the server's clock when this was read */
  now: number
}
