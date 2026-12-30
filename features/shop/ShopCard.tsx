'use client'

import { memo, type ReactNode } from 'react'
import { ThingArt, type ItemArtMe } from '@/components/ItemArt'
import { money } from '@/components/redesign/Island'
import { asPrice, bundleRarity, canWear, cost, daysOnShelf, isPast, isSupply, kindOf, missingFor, needsOf, priceOf, RARITY_NAME, rarityOf, returnShort, returnText, type Rarity } from './shopCatalog'
import type { Price, ShopBundle, ShopItem, UserStats } from './types'
import { bundleKey, itemKey } from './useShop'

const Coin = () => <span className="ic ic-coin" />
const Gem = () => <span className="ic ic-gem" />

/** The price on a card: red when the purse does not have it. */
function Tag({ price, was, purse }: { price: Price; was?: number; purse: Price | null }) {
  const short = !!purse && missingFor(price, purse) !== null
  const both = price.coins > 0 && price.gems > 0
  return (
    <span aria-hidden className={`pr ${short ? 'short' : ''} ${both ? 'wp4-both' : ''}`}>
      {price.coins > 0 && <><Coin /><b>{money(price.coins)}</b></>}
      {price.gems > 0 && <><Gem /><b>{money(price.gems)}</b></>}
      {was !== undefined && <s>{money(was)}</s>}
    </span>
  )
}

/** `byKey`: pressed with Enter or Space, so the focus goes on to what the card opens. */
type OnPick = (key: string, byKey: boolean) => void

interface CardProps {
  rarity: Rarity
  name: string
  /** what a screen reader says after the name */
  about: string
  art: ReactNode
  price: ReactNode
  on: boolean
  gone?: boolean
  flag?: { text: string; old?: boolean }
  stamp?: 'hot' | 'new' | 'sold'
  /** place in the shelf: cards come in one after another */
  k: number
  onPick: (byKey: boolean) => void
}

function Card({ rarity, name, about, art, price, on, gone, flag, stamp, k, onPick }: CardProps) {
  return (
    <div className={`itw r-${rarity} ${on ? 'on' : ''} ${gone ? 'gone' : ''}`} style={{ animationDelay: `${Math.min(k, 9) * 45}ms` }}>
      <button type="button" className="it" aria-pressed={on} aria-label={`${name}, ${about}`} onClick={(e) => onPick(e.detail === 0)}>
        <span aria-hidden className="art wp4-art">{art}</span>
        <span aria-hidden className="nm">{name}</span>
        {price}
      </button>
      {flag && <span aria-hidden className={`flag ${flag.old ? 'old' : ''}`}>{flag.text}</span>}
      {stamp && <span aria-hidden className={`stp stp-${stamp} ${stamp === 'sold' ? '' : 'wp4-stp'}`} />}
    </div>
  )
}

const Done = ({ text, icon = 'ic-check' }: { text: string; icon?: string }) => <span aria-hidden className="pr mine"><span className={`ic ${icon}`} /><b>{text}</b></span>

export const ItemCard = memo(function ItemCard({ item, me, purse, stats, resetAt, live, on, k, onPick }: {
  item: ShopItem
  me: ItemArtMe
  purse: Price | null
  stats: UserStats
  resetAt: string
  /** the season that is on */
  live: string | undefined
  on: boolean
  k: number
  onPick: OnPick
}) {
  const mine = item.owned && !isSupply(item)
  const past = isPast(item)
  const later = !past && !mine && !item.isDailyFree && !item.inRotation
  const rarity = rarityOf(item)
  const worn = canWear(item) && item.isEquipped

  const state = mine ? (worn ? 'Założone' : 'Posiadane') : past ? 'Niedostępne' : item.isDailyFree ? (item.dailyFreeClaimed ? 'Jutro znowu' : 'Za darmo') : later ? returnText(item) : null
  const price = mine || (item.isDailyFree && item.dailyFreeClaimed) ? <Done text={state ?? ''} />
    : past ? <Done text="Niedostępne" icon="a-lock" />
    : item.isDailyFree ? <span aria-hidden className="pr"><b>Za darmo</b></span>
    : later ? <Done text={returnShort(item)} icon="a-hour" />
    : <Tag price={asPrice(item)} was={item.onSale ? item.price : undefined} purse={purse} />

  const seasonal = !!live && item.season?.key === live
  const need = purse && item.isLocked && !mine && !past ? needsOf(item, stats).find((n) => !n.met) : undefined
  const flag = past && item.season ? { text: item.season.name, old: true }
    : item.onSale && !mine && !later ? { text: `-${item.salePercent}%` }
    : need ? { text: need.text, old: true }
    : seasonal ? { text: 'Sezon' }
    : !mine && daysOnShelf(item, resetAt) === 0 ? { text: 'Ostatni dzień', old: true }
    : undefined
  const about = [
    kindOf(item), RARITY_NAME[rarity], state?.toLowerCase() ?? cost(asPrice(item)), item.onSale && !state && `zamiast ${money(item.price)}`,
    flag?.old && flag.text, isSupply(item) && item.quantity > 0 && `masz ${item.quantity}`,
  ].filter(Boolean).join(', ')

  return (
    <Card
      rarity={rarity}
      name={item.name}
      about={about}
      art={<><ThingArt item={item} me={me} />{isSupply(item) && item.quantity > 0 && <i className="wp4-qty">×{item.quantity}</i>}</>}
      price={price}
      on={on}
      gone={past && !mine}
      flag={flag}
      // everything of the season that is on is new, and its flag says so already
      stamp={mine ? 'sold' : later || past ? undefined : item.isNew && !seasonal ? 'new' : item.onSale && priceOf(item) > 0 ? 'hot' : undefined}
      k={k}
      onPick={(byKey) => onPick(itemKey(item.id), byKey)}
    />
  )
})

/** The bag with what is in it sticking out. */
const BundleArt = ({ bundle, me }: { bundle: ShopBundle; me: ItemArtMe }) => (
  <span className="wp4-bag">{bundle.items.slice(0, 3).map((piece) => <span key={piece.id}><ThingArt item={piece} me={me} /></span>)}<i className="ic a-bag" /></span>
)

export const BundleCard = memo(function BundleCard({ bundle, me, purse, on, k, onPick }: {
  bundle: ShopBundle
  me: ItemArtMe
  purse: Price | null
  on: boolean
  k: number
  onPick: OnPick
}) {
  const rarity = bundleRarity(bundle)
  return (
    <Card
      rarity={rarity}
      name={bundle.name}
      about={['Zestaw', RARITY_NAME[rarity], bundle.ownedAll ? 'posiadane' : cost(bundle.price), bundle.discountPercent > 0 && `taniej o ${bundle.discountPercent}%`].filter(Boolean).join(', ')}
      art={<BundleArt bundle={bundle} me={me} />}
      price={bundle.ownedAll ? <Done text="Posiadane" /> : <Tag price={bundle.price} purse={purse} />}
      on={on}
      flag={!bundle.ownedAll && bundle.discountPercent > 0 ? { text: `-${bundle.discountPercent}%` } : undefined}
      stamp={bundle.ownedAll ? 'sold' : undefined}
      k={k}
      onPick={(byKey) => onPick(bundleKey(bundle.id), byKey)}
    />
  )
})
