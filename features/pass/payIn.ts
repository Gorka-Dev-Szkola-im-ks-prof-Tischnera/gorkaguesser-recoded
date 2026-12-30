import { flyToTarget, type FlyKind } from '@/features/loot'

/** Coins and gems leave the thing that was pressed and fly to the purse on the island. Decoration: call `bump()` for the numbers. */
export function flyFrom(from: Element | null | undefined, { coins = 0, gems = 0 }: { coins?: number; gems?: number }) {
  const box = from?.getBoundingClientRect()
  const kinds: FlyKind[] = [...Array<FlyKind>(coins ? 5 : 0).fill('coins'), ...Array<FlyKind>(gems ? 3 : 0).fill('gems')]
  if (kinds.length) flyToTarget(kinds, box && { origin: { x: box.left + box.width / 2, y: box.top + box.height / 2 } })
}
