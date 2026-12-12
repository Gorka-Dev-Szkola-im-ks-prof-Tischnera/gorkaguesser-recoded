/**
 * What an item costs and whether it is on the shelf today.
 *
 * `/api/shop` renders these numbers, `/api/shop/buy` charges them and
 * `/api/gifts` charges them on someone else's behalf. All three used to derive
 * the sale percentage from `DailyShopState` with their own copy of the same
 * arithmetic, which is exactly the kind of duplication that drifts: a shop
 * showing -20% while the till charges full price is a bug report nobody can
 * reproduce. One module, one formula.
 */

import { getDailyRotation } from '@/lib/shopRotation'
import { isSellableCategory } from '@/lib/chatStickers'

/** The slice of a ShopItem row these helpers actually read. */
export interface PricedItem {
  id: number
  price: number
  onSale: boolean
  salePercent: number
  saleEndsAt: Date | string | null
  isDailyFree: boolean
  isLimitedEdition: boolean
  limitedUntil: Date | string | null
  /** The "Stała oferta": always on sale, never rotates. Optional so a caller
   *  that selects fewer columns still type-checks; such items are then judged
   *  by today's snapshot, which lists the Stała oferta too. */
  isPermanent?: boolean
  /** Optional for the same reason; when given, a category the shop does not
   *  sell yet (chat stickers before CHAT_STICKERS_LIVE) is never available. */
  category?: string
}

/** Today's rotation, as lib/shopRotation.ts wrote it at the first request after midnight. */
export interface DailyShopSnapshot {
  /** Item ids on the shelf today. */
  rotationIds: number[]
  /** Item ids discounted today. Always a subset of `rotationIds`. */
  saleItemIds: number[]
}

export const EMPTY_SNAPSHOT: DailyShopSnapshot = { rotationIds: [], saleItemIds: [] }

export function todayString(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/**
 * Today's rotation (lib/shopRotation.ts). The first call of the day writes the
 * row; the write is race-safe (unique date, losers read the winner's row), so
 * the shop, the till and the gift flow can all call this.
 */
export async function readDailyShopSnapshot(now: Date = new Date()): Promise<DailyShopSnapshot> {
  const rotation = await getDailyRotation(now)
  return { rotationIds: rotation.rotationIds, saleItemIds: rotation.saleItemIds }
}

/**
 * The daily discount for an item picked for today's sale: 5–30%, stable for the
 * whole day because it is derived from the id and the date rather than rolled.
 */
export function dailySalePercent(itemId: number, now: Date = new Date()): number {
  return 5 + ((itemId * 17 + now.getDate()) % 26)
}

/** An admin sale counts only while `saleEndsAt` is in the future (or unset). */
export function adminSaleActive(item: PricedItem, now: Date = new Date()): boolean {
  return item.onSale && (!item.saleEndsAt || new Date(item.saleEndsAt) > now)
}

/** The larger of the admin sale and today's rotation sale. */
export function effectiveSalePercent(item: PricedItem, snapshot: DailyShopSnapshot, now: Date = new Date()): number {
  const daily = snapshot.saleItemIds.includes(item.id) ? dailySalePercent(item.id, now) : 0
  return Math.max(adminSaleActive(item, now) ? item.salePercent : 0, daily)
}

/** What the item actually costs right now, discount included. */
export function effectiveItemPrice(item: PricedItem, snapshot: DailyShopSnapshot, now: Date = new Date()): number {
  const percent = effectiveSalePercent(item, snapshot, now)
  return percent > 0 ? Math.round(item.price * (1 - percent / 100)) : item.price
}

/**
 * Is the item purchasable today? Daily-free items, live limited editions and
 * the Stała oferta always are; everything else has to be on today's shelf.
 * The limited check comes first: class titles are permanent AND a limited
 * edition that ended at the epoch, and must stay unsellable.
 */
export function isItemAvailable(item: PricedItem, snapshot: DailyShopSnapshot, now: Date = new Date()): boolean {
  if (item.category !== undefined && !isSellableCategory(item.category)) return false
  if (item.isDailyFree) return true
  if (item.isLimitedEdition) return !item.limitedUntil || new Date(item.limitedUntil) > now
  if (item.isPermanent) return true
  return snapshot.rotationIds.includes(item.id)
}
