/**
 * Everything that turns up over a page when a player gets or uses something: chests, presents, a new level, juice, putting something on.
 * Call an opener from an event handler, on any page inside <AppShell>; components/redesign/app/AppOver.tsx draws the screens. The purse on
 * the island and the boosts are brought up to date here: a page only reloads its own lists, in `onDone`.
 *
 *   openChest('shop', inventoryId)               a chest: 'daily' and 'puzzle' need no id
 *   openDrink({ item, quantity, onDone })        a boost from the backpack
 *   openWear({ item, onDone })                   a frame, title, theme, nick style, font or pin
 *   openGift({ from, item, onDone })             a present somebody sent, from its notification
 *   openLevelUp(pass.unlocked, pass.to)          a new level of the pass
 */
import { openScene } from './lootStore'
import type { DrinkRequest, GiftRequest, WearRequest } from './types'

export type { DrinkRequest, GiftRequest, Giver, LootItem, WearRequest } from './types'

/** Drink a boost: hold the carton, and POST /api/boost/activate starts it. A weaker one than the one that runs is refused before it is opened. */
export const openDrink = (ask: DrinkRequest) => openScene({ kind: 'drink', ask })

/** Put something on: a frame flies onto the avatar, the rest pops onto the player's own card. POST /api/shop/equip. */
export const openWear = (ask: WearRequest) => openScene({ kind: 'wear', ask })

/** Unwrap a present. The thing is in the backpack since it was sent; this is where the player sees it. */
export const openGift = (ask: GiftRequest) => openScene({ kind: 'gift', ask })

/** A new level of the pass, with what it unlocked. */
export { openLevelUp } from '@/features/chests/levelUpStore'

/** Open a chest, or come back to one left half open. `useChestStore` tells whether one is on the screen (`phase !== 'idle'`) and why it did not open (`error`). */
export { openChest, useChestStore, type PendingChest } from '@/features/chests/chestStore'

/** The dialog that sends a present to a friend. Put it where a page puts its sheets (`overlay`). */
export { default as GiftFlowModal } from '@/features/gifting/GiftFlowModal'

/** Coins and gems on their way to the purse, sparks. Decoration: nothing waits for them, and they do nothing with reduced motion. */
export { flyToTarget, type FlyKind } from '@/features/rewards/flyToTarget'
export { burstAt, burstFromElement } from '@/features/rewards/burstAt'
