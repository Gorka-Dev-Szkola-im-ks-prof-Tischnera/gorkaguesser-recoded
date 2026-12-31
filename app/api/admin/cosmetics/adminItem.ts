import type { ShopItem } from '@/lib/generated/prisma/client'
import { seasonTag, type SeasonIndex } from '@/lib/seasonItems'

/**
 * A shop item as every answer of the admin's cosmetics routes gives it: all
 * columns, and `season`, the season it was made for. `season.gone` means that
 * season is over, so the item is out of the shop unless its `keepAfterSeason` is
 * true. Everywhere else a thing that stays carries no season at all; here the
 * admin decides about it and has to see it.
 */
export function adminItem(item: ShopItem, seasons: SeasonIndex) {
  return { ...item, season: seasonTag({ ...item, keepAfterSeason: false }, seasons) }
}
