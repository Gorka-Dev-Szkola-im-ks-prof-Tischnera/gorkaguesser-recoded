import { prisma } from '@/lib/prisma'

/**
 * Feature unlocks sold as shop items (`itemType: 'unlock'`).
 *
 * There are three of them (prisma/shopSeed.ts): "Odblokowanie banera",
 * "Animowany avatar" and "Animowany baner". Only the first one flips
 * `User.bannerUnlocked`; the shop, the season pass and gifting used to set the
 * flag for ANY unlock, so buying "Animowany avatar" (150 gems) also unlocked
 * the 2000-coin static banner. Every grant site asks this module instead.
 *
 * `ShopItem.name` is the lookup key, the same way the avatar and banner routes
 * already find the two "Animowany" items.
 */
export const BANNER_UNLOCK_ITEM_NAME = 'Odblokowanie banera'

/** Whether granting this item should set `User.bannerUnlocked`. */
export function grantsBannerUnlock(item: { name: string } | null | undefined): boolean {
  return item?.name === BANNER_UNLOCK_ITEM_NAME
}

/**
 * Whether the player may set a static banner: the flag, or owning the unlock
 * item (a chest or a class reward can hand it out without touching the flag).
 * Owning it repairs the flag on the way, so the profile UI catches up.
 */
export async function hasBannerUnlock(userId: number): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { bannerUnlocked: true } })
  if (!user) return false
  if (user.bannerUnlocked) return true

  const owned = await prisma.userInventory.findFirst({
    where: { userId, item: { name: BANNER_UNLOCK_ITEM_NAME } },
    select: { id: true },
  })
  if (!owned) return false

  await prisma.user.update({ where: { id: userId }, data: { bannerUnlocked: true } })
  return true
}
