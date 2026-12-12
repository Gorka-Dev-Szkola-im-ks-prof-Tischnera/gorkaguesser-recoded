/**
 * Whole days since an account was created, the unit `ShopItem.requiredAccountAgeDays`
 * is written in. One helper so the shop listing (/api/shop), the till
 * (/api/shop/buy) and gifting (/api/gifts) agree on when an item unlocks.
 */
export function accountAgeDays(createdAt: Date, now: number = Date.now()): number {
  return Math.floor((now - createdAt.getTime()) / 86_400_000)
}
