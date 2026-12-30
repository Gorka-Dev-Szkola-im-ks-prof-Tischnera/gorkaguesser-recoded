/**
 * The rules of gifting, in one place.
 *
 * `POST /api/gifts` enforces them and `GET /api/gifts/recipients` renders them
 * as per-friend badges in the picker, so the two have to agree exactly: a
 * picker that offers a friend the API then refuses is worse than no picker.
 *
 * ── The rules ──────────────────────────────────────────────────────────────
 *
 *  1. You cannot gift yourself, and you can only gift an accepted friend.
 *  2. Daily-free items are not giftable: the recipient can claim them for
 *     nothing today, so charging the sender for one is a trap.
 *  3. A non-consumable the recipient already owns is refused. Consumables
 *     stack, so a second potion is a perfectly good present.
 *  4. **A wish is a wish.** Anything on the recipient's wishlist can be gifted
 *     at any time, even out of rotation and even if they have not unlocked it
 *     yet. That is the whole point of a wishlist.
 *  5. Anything NOT on their wishlist has to be something they could have
 *     bought themselves right now: in today's rotation, and past its unlock
 *     requirements. Without this, two accounts could gift each other
 *     off-rotation items back and forth and the daily shop would mean nothing.
 *  6. What is gone is gone: a thing whose season is over (lib/seasonItems.ts)
 *     and a limited edition that has ended. Nobody can buy it, so nobody can
 *     give it either, and no wish brings it back. That also covers the class
 *     titles, which cost nothing and only come from the class (lib/clans.ts).
 *
 * The sender's own inventory is deliberately absent from all of this. Owning an
 * item has never had anything to do with being able to buy one for a friend.
 * The old code checked it, and the result was that you could only gift things
 * you did not have.
 */

import { displayStreak } from '@/lib/streak'
import { isSellableCategory } from '@/lib/chatStickers'
import { accountAgeDays } from '@/lib/accountAge'
import { isRetired } from '@/lib/seasonItems'
import {
  isItemAvailable,
  type DailyShopSnapshot,
  type PricedItem,
} from '@/lib/shopPricing'

export interface GiftableItem extends PricedItem {
  isActive: boolean
  itemType: string
  category: string
  requiredLevel: number
  requiredGamesPlayed: number
  requiredTotalScore: number
  requiredDailyStreak: number
  requiredAccountAgeDays: number
}

/** Everything about the recipient that the rules above look at. */
export interface GiftRecipientState {
  isBanned: boolean
  /** Holds a copy already. For consumables this is not a blocker. */
  owns: boolean
  /** The item is on their wishlist: rule 4. */
  wishlisted: boolean
  level: number
  gamesPlayed: number
  totalScore: number
  dailyStreak: number
  streakLastDay: string | null
  streakBest: number
  createdAt: Date
}

export type GiftBlockReason =
  | 'inactive'
  | 'retired'
  | 'daily_free'
  | 'self'
  | 'not_friend'
  | 'banned'
  | 'owns'
  | 'unavailable'
  | 'locked'

/** Polish copy for each refusal, used by the API and mirrored in the picker. */
export const GIFT_BLOCK_MESSAGE: Record<GiftBlockReason, string> = {
  inactive: 'Przedmiot nie istnieje',
  retired: 'Sezon tej rzeczy już się skończył, więc nie da się jej podarować',
  daily_free: 'Ten przedmiot jest dziś darmowy, odbiorca weźmie go sam',
  self: 'Nie możesz podarować przedmiotu sobie',
  not_friend: 'Prezenty możesz wysyłać tylko znajomym',
  banned: 'Konto odbiorcy jest zablokowane',
  owns: 'Odbiorca już to ma',
  unavailable: 'Nie ma tego dziś w sklepie, dodaj to na listę życzeń',
  locked: 'Odbiorca nie spełnia jeszcze wymagań tego przedmiotu',
}

/** Short badge copy for the recipient picker: the same reasons, tighter. */
export const GIFT_BLOCK_BADGE: Record<GiftBlockReason, string> = {
  inactive: 'NIEDOSTĘPNE',
  retired: 'NIEDOSTĘPNE',
  daily_free: 'DZIŚ DARMOWE',
  self: 'TO TY',
  not_friend: 'NIE ZNAJOMY',
  banned: 'ZABLOKOWANY',
  owns: 'JUŻ MA',
  unavailable: 'POZA ROTACJĄ',
  locked: 'ZA WYSOKIE WYMAGANIA',
}

export function isConsumableItem(item: Pick<GiftableItem, 'itemType' | 'category'>): boolean {
  return item.itemType === 'consumable' || item.category === 'boost'
}

/** Unlock gates the recipient has not cleared yet, as human-readable labels. */
export function unmetRequirements(
  item: GiftableItem,
  recipient: GiftRecipientState,
  now: Date = new Date(),
): string[] {
  const unmet: string[] = []
  const ageDays = accountAgeDays(recipient.createdAt, now.getTime())
  if (item.requiredLevel > 0 && recipient.level < item.requiredLevel)
    unmet.push(`Poziom ${item.requiredLevel}`)
  if (item.requiredGamesPlayed > 0 && recipient.gamesPlayed < item.requiredGamesPlayed)
    unmet.push(`${item.requiredGamesPlayed} rozegranych gier`)
  if (item.requiredTotalScore > 0 && recipient.totalScore < item.requiredTotalScore)
    unmet.push(`${item.requiredTotalScore.toLocaleString('pl-PL')} łącznych punktów`)
  if (item.requiredDailyStreak > 0 && displayStreak(recipient, now) < item.requiredDailyStreak)
    unmet.push(`Seria ${item.requiredDailyStreak} dni`)
  if (item.requiredAccountAgeDays > 0 && ageDays < item.requiredAccountAgeDays)
    unmet.push(`Konto ${item.requiredAccountAgeDays}+ dni`)
  return unmet
}

/**
 * Why this item cannot be gifted to this person, or `null` when it can.
 *
 * Order matters: the first reason returned is the one the UI shows, so the
 * facts about the item come before the facts about the recipient.
 */
export function giftBlockReason(
  item: GiftableItem,
  recipient: GiftRecipientState,
  snapshot: DailyShopSnapshot,
  now: Date = new Date(),
): GiftBlockReason | null {
  if (!item.isActive) return 'inactive'
  if (isRetired(item, snapshot.seasons)) return 'retired'
  if (item.isDailyFree) return 'daily_free'
  if (recipient.isBanned) return 'banned'
  if (recipient.owns && !isConsumableItem(item)) return 'owns'
  // Not sold at all yet (chat stickers before CHAT_STICKERS_LIVE): no wish
  // makes it giftable.
  if (!isSellableCategory(item.category)) return 'unavailable'
  const available = isItemAvailable(item, snapshot, now)
  if (item.isLimitedEdition && !available) return 'unavailable'
  // Rule 4: a wish overrides rotation and unlock gates alike.
  if (recipient.wishlisted) return null
  if (!available) return 'unavailable'
  if (unmetRequirements(item, recipient, now).length > 0) return 'locked'
  return null
}
