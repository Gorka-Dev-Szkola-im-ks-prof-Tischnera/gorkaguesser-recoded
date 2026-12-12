'use client'

import { GGIcon } from '@/components/gg'
import { cn } from '@/lib/utils'
import {
  categoryLabel, effectivePrice, isOneOff, leavesLabel, rarityKey, rarityStyle, requirementLabels, returnLabel,
} from '@/features/shop/shopCatalog'
import { PriceTag, ShopBadge } from '@/features/shop/shopUi'
import { ShopItemArt } from '@/features/shop/ShopItemArt'
import type { ShopIdentity } from '@/features/shop/useShopData'
import type { ShopItem } from '@/features/shop/types'

/**
 * One item on the shelf. The whole card is one button: it opens the item (a
 * sheet on a phone, the sticky try-on on a desktop), where buying, equipping
 * and gifting live. A mouse hover previews it in the try-on as well.
 *
 * Badges, at most two on the art: "Nowość" for the new season's items, then
 * the sale or "Gratis". The state (Założone, Masz, out of rotation, locked)
 * sits in the footer where the price would be, so it never covers the art.
 */
export default function ShopItemCard({
  item,
  me,
  guest,
  resetAt,
  selected,
  index,
  onOpen,
  onHover,
}: {
  item: ShopItem
  me: ShopIdentity | null
  guest: boolean
  resetAt: string | null
  selected: boolean
  index: number
  onOpen: (item: ShopItem) => void
  onHover?: (item: ShopItem | null) => void
}) {
  const rarity = rarityKey(item.rarity)
  const r = rarityStyle(rarity)
  const out = item.rotation === 'poza'
  const owned = item.owned && isOneOff(item)
  const locked = !guest && item.isLocked && !item.owned
  const reqs = locked ? requirementLabels(item) : []
  const leaves = resetAt ? leavesLabel(item, resetAt) : null
  const price = effectivePrice(item)

  const badges: { tone: 'pink' | 'yellow' | 'lime' | 'cyan' | 'ink' | 'paper'; text: string }[] = []
  if (item.isNew) badges.push({ tone: 'pink', text: 'Nowość' })
  if (!out && item.isDailyFree && !item.dailyFreeClaimed) badges.push({ tone: 'lime', text: 'Gratis' })
  else if (!out && item.onSale && item.salePercent > 0) badges.push({ tone: 'yellow', text: `-${item.salePercent}%` })

  let foot: React.ReactNode
  if (item.isEquipped) {
    foot = <span className="gg-shop-state gg-shop-state--on">Założone</span>
  } else if (owned) {
    foot = <span className="gg-shop-state gg-shop-state--own">{item.category === 'sticker' ? 'W kolekcji' : 'Masz'}</span>
  } else if (out) {
    foot = <span className="gg-shop-state gg-shop-state--out">{returnLabel(item)}</span>
  } else if (item.isDailyFree) {
    foot = <span className="gg-shop-state gg-shop-state--own">{item.dailyFreeClaimed ? 'Odebrane' : 'Za darmo'}</span>
  } else if (locked) {
    foot = (
      <span className="gg-shop-state gg-shop-state--lock" title={reqs.join(' · ')}>
        <GGIcon group="object" name="lock" size={13} /> {reqs[0] ?? 'Zablokowane'}
      </span>
    )
  } else {
    foot = <PriceTag amount={price} currency={item.currency} was={item.onSale ? item.originalPrice : null} size="sm" />
  }

  const stateText = item.isEquipped ? 'założone'
    : owned ? 'masz'
    : out ? returnLabel(item).toLowerCase()
    : item.isDailyFree ? 'za darmo'
    : locked ? `wymaga: ${reqs.join(', ')}`
    : `${price} ${item.currency === 'gems' ? 'gemów' : 'monet'}`

  return (
    <button
      type="button"
      className={cn('gg-shop-card', out && 'is-out', selected && 'is-selected', `gg-rarity-${rarity}`)}
      style={{ '--gg-i': Math.min(index, 12), '--gg-rarity': r.bg } as React.CSSProperties}
      aria-pressed={selected}
      aria-label={`${item.name}, ${categoryLabel(item)}, ${r.label}${item.isNew ? ', nowość' : ''}, ${stateText}`}
      onClick={() => onOpen(item)}
      onMouseEnter={onHover ? () => onHover(item) : undefined}
    >
      <span className="gg-shop-card__well">
        <ShopItemArt item={item} me={me} box={124} />
        {badges.length > 0 && (
          <span className="gg-shop-card__badges">
            {badges.map((b) => <ShopBadge key={b.text} tone={b.tone}>{b.text}</ShopBadge>)}
          </span>
        )}
        {item.isPermanent && <span className="gg-shop-card__corner">Stała oferta</span>}
        {!item.isPermanent && leaves === 'Ostatni dzień' && <span className="gg-shop-card__corner is-hot">Ostatni dzień</span>}
        {item.quantity > 0 && !isOneOff(item) && <span className="gg-shop-card__qty">x{item.quantity}</span>}
      </span>
      <span className="gg-shop-card__body">
        <span className="gg-shop-card__kind">
          <span className="gg-shop-card__dot" aria-hidden />
          {r.label} · {categoryLabel(item)}
        </span>
        <span className="gg-shop-card__name">{item.name}</span>
        <span className="gg-shop-card__foot">{foot}</span>
      </span>
    </button>
  )
}
