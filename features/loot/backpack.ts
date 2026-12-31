import { ask } from './ask'
import type { LootItem } from './types'

interface Row {
  quantity: number
  isEquipped: boolean
  item: LootItem
}

/** What the player has, each with all it takes to draw it and put it on. Empty when the server does not answer: nothing depends on it. */
export async function backpack(): Promise<Row[]> {
  const answer = await ask<{ inventory: Row[] }>('/api/shop/wardrobe')
  return answer.ok ? answer.data.inventory : []
}
