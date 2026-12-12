'use client'

import { createContext, useContext } from 'react'
import type { ShopData } from '@/features/shop/types'

/**
 * The shop listing the server already built for a guest (app/(app)/shop/
 * layout.tsx), so the first HTML holds the shelf instead of a skeleton: what
 * a crawler and a first-time visitor see before any script runs. Null for a
 * signed-in player, whose listing depends on what they own and is fetched in
 * the browser as before (features/shop/useShopData.ts).
 */
const ShopSeedContext = createContext<ShopData | null>(null)

export function ShopSeedProvider({ seed, children }: { seed: ShopData | null; children: React.ReactNode }) {
  return <ShopSeedContext.Provider value={seed}>{children}</ShopSeedContext.Provider>
}

export function useShopSeed(): ShopData | null {
  return useContext(ShopSeedContext)
}
