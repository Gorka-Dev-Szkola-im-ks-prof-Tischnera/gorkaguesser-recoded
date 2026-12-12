/**
 * The wire shapes of /api/friends/** (client-safe: types and one pure
 * helper). Every player in them is a PlayerCard, so the page draws them with
 * <PlayerChip>, plus their badge ids and class label.
 */

import type { PlayerCard } from '@/lib/playerCosmetics'
import type { BadgeId } from '@/lib/badges'
import type { VisibleStatus } from '@/lib/socket/realtimeContract'

export interface FriendCard extends PlayerCard {
  badges: BadgeId[]
  /** "2B" style label: the class team, else the GorkaAPI school class. */
  schoolClass: string | null
}

export interface FriendEntry extends FriendCard {
  /** When the friendship began (ISO). */
  since: string
  status: VisibleStatus
  /** Their lobby code, for friends who are in one (presence shows it to friends only). */
  room: string | null
  /** Null when they hide their status. */
  lastActiveAt: string | null
}

export interface RequestEntry extends FriendCard {
  /** When the request (or block) was made (ISO). */
  at: string
}

export interface FriendsPayload {
  friends: FriendEntry[]
  incoming: RequestEntry[]
  outgoing: RequestEntry[]
  blocked: RequestEntry[]
}

/** How the caller stands with a search result or suggestion. */
export type SearchRelation = 'none' | 'friends' | 'pending_sent' | 'pending_received'

export interface SearchEntry extends FriendCard {
  relation: SearchRelation
  /** Friends in common with the caller. */
  mutual: number
}

export interface SuggestionEntry extends FriendCard {
  reasons: ('class' | 'mutual' | 'recent')[]
  mutual: number
}

export function toFriendCard(
  id: number,
  cards: Map<number, PlayerCard>,
  badges: Map<number, BadgeId[]>,
  classes: Map<number, string>,
): FriendCard | null {
  const card = cards.get(id)
  if (!card) return null
  return { ...card, badges: badges.get(id) ?? [], schoolClass: classes.get(id) ?? null }
}
