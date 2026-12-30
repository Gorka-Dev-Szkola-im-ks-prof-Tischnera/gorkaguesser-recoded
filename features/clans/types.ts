import type { PlayerCosmetics } from '@/lib/playerCosmetics'

/** A class in the ranking: GET /api/clans. */
export interface ClassRow {
  id: number
  slug: string
  name: string
  color: string
  motto: string
  points: number
  members: number
  /** rewards the class has opened, 0 to 10 */
  tier: number
  rank: number
}

export interface MyClass {
  clanId: number
  slug: string
  name: string
  joinedAt: string
  switchOpensAt: string
  canSwitch: boolean
  myPoints: number
  todayPoints: number
}

export interface ClassRules {
  dailyCap: number
  minContribution: number
  switchCooldownDays: number
  tierPoints: number[]
}

export interface ClassesPayload {
  /** 'Sezon „Plan lekcji”', from the Season table */
  seasonLabel: string
  rules: ClassRules
  mine: MyClass | null
  clans: ClassRow[]
}

export interface ClassReward {
  id: number
  tier: number
  pointsNeeded: number
  name: string
  /** an emoji, for a thing that has no picture */
  icon: string
  rewardType: 'coins' | 'gems' | 'xp' | 'item'
  rewardValue: number
  itemCategory: string | null
  titleEffect: string | null
  unlocked: boolean
  claimed: boolean
  claimable: boolean
}

/** Somebody who has given the class points this season. They may play for another one by now. */
export interface Giver {
  rank: number
  points: number
  id: number
  username: string
  displayName: string
  avatarUrl: string | null
  cosmetics: PlayerCosmetics
  stillMember: boolean
  isMe: boolean
}

/** One class from the inside: GET /api/clans/<slug>. */
export interface ClassDetail {
  clan: Pick<ClassRow, 'id' | 'slug' | 'name' | 'color' | 'motto'> & { isActive: boolean }
  total: number
  tier: number
  memberCount: number
  me: { isMember: boolean; myPoints: number; eligible: boolean; minContribution: number }
  rewards: ClassReward[]
  top: Giver[]
}
