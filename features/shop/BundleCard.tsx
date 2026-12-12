'use client'

import { cn } from '@/lib/utils'
import { ShopItemArt } from '@/features/shop/ShopItemArt'
import { fmt } from '@/features/shop/shopCatalog'
import { DualPrice, ShopBadge } from '@/features/shop/shopUi'
import type { ShopIdentity } from '@/features/shop/useShopData'
import type { ShopBundle } from '@/features/shop/types'

/**
 * A bundle on the shelf: its pieces fanned out like stickers, the saving, and
 * one button that opens it (try-on wearing every piece, then buy). Shows what
 * the player already owns, since they only pay for the rest.
 */
export default function BundleCard({
  bundle,
  me,
  selected,
  index,
  onOpen,
  onHover,
}: {
  bundle: ShopBundle
  me: ShopIdentity | null
  selected: boolean
  index: number
  onOpen: (bundle: ShopBundle) => void
  onHover?: (bundle: ShopBundle | null) => void
}) {
  const owned = bundle.items.filter((i) => i.owned).length
  const saving = {
    coins: Math.max(0, bundle.fullPrice.coins - bundle.price.coins),
    gems: Math.max(0, bundle.fullPrice.gems - bundle.price.gems),
  }
  const hasSaving = saving.coins > 0 || saving.gems > 0
  const savingText = [saving.coins > 0 && `${fmt(saving.coins)} monet`, saving.gems > 0 && `${fmt(saving.gems)} gemów`]
    .filter(Boolean)
    .join(' + ')

  return (
    <button
      type="button"
      className={cn('gg-bundle', bundle.ownedAll && 'is-done', selected && 'is-selected')}
      style={{ '--gg-i': Math.min(index, 8) } as React.CSSProperties}
      aria-pressed={selected}
      onClick={() => onOpen(bundle)}
      onMouseEnter={onHover ? () => onHover(bundle) : undefined}
    >
      <span className="gg-bundle__head">
        <span className="gg-bundle__icon" aria-hidden>{bundle.icon}</span>
        <span className="gg-bundle__name">{bundle.name}</span>
        {bundle.discountPercent > 0 && <ShopBadge tone="yellow">-{bundle.discountPercent}%</ShopBadge>}
      </span>
      <span className="gg-bundle__fan" aria-hidden>
        {bundle.items.map((i) => (
          <span key={i.id} className={cn('gg-bundle__piece', i.owned && 'is-owned')}>
            <ShopItemArt item={i} me={me} box={76} />
          </span>
        ))}
      </span>
      <span className="gg-bundle__desc">{bundle.description}</span>
      <span className="gg-bundle__foot">
        {bundle.ownedAll ? (
          <span className="gg-shop-state gg-shop-state--on">Masz cały zestaw</span>
        ) : (
          <>
            <DualPrice price={bundle.price} was={hasSaving ? bundle.fullPrice : null} size="sm" />
            <span className="gg-bundle__save">
              {hasSaving ? `Oszczędzasz ${savingText}` : owned > 0 ? `Masz ${owned} z ${bundle.items.length}` : ''}
            </span>
          </>
        )}
      </span>
    </button>
  )
}
