/** Shared shapes for the gifting flow — the picker, the modal and the ceremony. */

import type { ItemArtItem } from '@/components/ItemArt'
import type { PlayerCosmetics } from '@/lib/playerCosmetics'

/** Enough of a shop item to preview it, price it and gift it. */
export interface GiftItem extends ItemArtItem {
  id: number
  price: number
  currency: string
  itemType?: string
  rarity?: string
  /** Discount already folded into `price`, for the "was 500" strike-through. */
  salePercent?: number
  originalPrice?: number | null
}

/** Someone who could receive `GiftItem`, as `/api/gifts/recipients` returns them. */
export interface GiftRecipient {
  id: number
  username: string
  displayName: string
  avatarUrl: string | null
  /** Frame, nickname style, font and tag (lib/cosmetics.ts). */
  cosmetics?: PlayerCosmetics
  level?: number
  isOnline?: boolean
  /** They have it on their wishlist — the picker puts these first. */
  wishlisted?: boolean
  owns?: boolean
  giftable?: boolean
  blockReason?: string | null
  /** Short uppercase reason for the badge, e.g. "JUŻ MA". */
  blockBadge?: string | null
  /** Unlock gates they have not cleared, when `blockReason` is 'locked'. */
  missing?: string[]
}

/** The `gift` object `POST /api/gifts` hands back on success. */
export interface GiftResult {
  item: GiftItem
  receiver: Pick<GiftRecipient, 'id' | 'username' | 'displayName' | 'avatarUrl'>
  spent: { currency: string; amount: number; salePercent: number }
  balance: { coins: number; gems: number }
}
