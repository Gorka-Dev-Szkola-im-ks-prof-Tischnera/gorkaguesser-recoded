import { say } from '@/components/redesign/app/say'
import { openChest, openDrink, openWear, useChestStore } from '@/features/loot'
import { EQUIPPABLE_CATEGORIES } from '@/lib/equipCategory'
import type { PassItem } from './types'

/** What a player can do with a thing right after it has come in. */
export interface Offer {
  word: 'Załóż' | 'Wypij' | 'Otwórz'
  run: () => void
}

/** Put it on, drink it, open it, or null for a thing that only lies in the backpack. `onDone` is not called for a chest: watch `useChestStore`. */
export function offerFor(item: PassItem, onDone: () => void): Offer | null {
  if (EQUIPPABLE_CATEGORIES.includes(item.category)) return { word: 'Załóż', run: () => openWear({ item, onDone }) }
  if (item.category === 'boost') return { word: 'Wypij', run: () => openDrink({ item, onDone }) }
  if (item.chestTierKey) return { word: 'Otwórz', run: () => void openOwned(item.id) }
  return null
}

/** Opens one chest of this kind from the backpack. */
async function openOwned(itemId: number) {
  try {
    const res = await fetch('/api/chests', { cache: 'no-store' })
    const { owned = [] } = (await res.json()) as { owned?: { inventoryId: number; itemId: number }[] }
    const mine = owned.find((o) => o.itemId === itemId)
    if (mine) return await openOrSay('shop', mine.inventoryId)
  } catch {
    // offline: said below
  }
  say('Skrzynka się zacięła. Leży w plecaku, spróbuj za chwilę.', { bad: true })
}

/** A chest that will not open says why. */
export async function openOrSay(source: 'daily' | 'shop', inventoryId?: number) {
  await openChest(source, inventoryId)
  const { error } = useChestStore.getState()
  if (error) say(error, { bad: true })
}
