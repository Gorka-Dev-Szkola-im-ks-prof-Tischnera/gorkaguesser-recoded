'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { GGIcon, GGNum } from '@/components/gg'
import { ItemArt } from '@/components/ItemArt'
import { SEASON_FONTS } from '@/lib/shopFonts'
import { cn } from '@/lib/utils'
import { plural } from '@/lib/mapCoverage'
import { GuestBuyCTA } from '@/features/shop/GuestCTAs'
import { TryOn } from '@/features/shop/TryOn'
import { ShopItemArt } from '@/features/shop/ShopItemArt'
import { canTryOn, toPiece } from '@/features/shop/look'
import {
  categoryLabel, effectivePrice, fmt, isConsumable, isEquippable, isOneOff, leavesLabel, rarityKey, requirementLabels,
  returnLabel,
} from '@/features/shop/shopCatalog'
import { DualPrice, PriceTag, RarityTape, ShopBadge } from '@/features/shop/shopUi'
import type { ShopState } from '@/features/shop/useShopData'
import type { Price, ShopBundle, ShopItem } from '@/features/shop/types'

// ── Shared bits ─────────────────────────────────────────────────────────────

const BTN = 'gg-shop-btn'

function currencyWord(currency: 'coins' | 'gems', n: number): string {
  return currency === 'gems' ? plural(n, 'gem', 'gemy', 'gemów') : plural(n, 'moneta', 'monety', 'monet')
}

/** What is missing to afford `price`, as Polish copy, or null when it is affordable. */
function shortfall(price: Price, balance: Price): string | null {
  const parts: string[] = []
  const coins = price.coins - balance.coins
  const gems = price.gems - balance.gems
  if (coins > 0) parts.push(`${fmt(coins)} ${currencyWord('coins', coins)}`)
  if (gems > 0) parts.push(`${fmt(gems)} ${currencyWord('gems', gems)}`)
  return parts.length ? `Brakuje ${parts.join(' i ')}` : null
}

/**
 * The purchase confirmation: the price, what the player has, and what will be
 * left, per currency. The server charges its own price; this is the same
 * number it will charge, shown before the tap that commits it.
 */
function ConfirmBox({
  title,
  price,
  balance,
  busy,
  onConfirm,
  onCancel,
}: {
  title: string
  price: Price
  balance: Price
  busy: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const rows = (['coins', 'gems'] as const).filter((c) => price[c] > 0)
  const missing = shortfall(price, balance)
  return (
    <div className="gg-confirm" role="group" aria-labelledby="gg-confirm-h">
      <p id="gg-confirm-h" className="gg-confirm__title">Kupić: {title}?</p>
      <table className="gg-confirm__table">
        <tbody>
          <tr>
            <th scope="row">Cena</th>
            <td><DualPrice price={price} size="sm" /></td>
          </tr>
          <tr>
            <th scope="row">Masz</th>
            <td>
              <span className="inline-flex flex-wrap items-center gap-1.5">
                {rows.map((c) => <PriceTag key={c} amount={balance[c]} currency={c} size="sm" />)}
              </span>
            </td>
          </tr>
          <tr className="is-after">
            <th scope="row">Zostanie</th>
            <td>
              <span className="inline-flex flex-wrap items-center gap-1.5">
                {rows.map((c) => <PriceTag key={c} amount={Math.max(0, balance[c] - price[c])} currency={c} size="sm" />)}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
      {missing && <p className="gg-confirm__warn" role="alert">{missing}</p>}
      <div className="gg-confirm__actions">
        <button type="button" className={cn(BTN, 'gg-shop-btn--ghost')} onClick={onCancel} disabled={busy}>
          Wróć
        </button>
        <button type="button" className={cn(BTN, 'gg-shop-btn--buy')} onClick={onConfirm} disabled={busy || !!missing} autoFocus>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Tak, kupuję
        </button>
      </div>
    </div>
  )
}

function RotationLine({ item, resetAt }: { item: ShopItem; resetAt: string | null }) {
  if (item.rotation === 'stala') {
    return <p className="gg-detail__rot"><GGIcon group="object" name="key" size={16} /> Stała oferta: zawsze w sklepie</p>
  }
  if (item.rotation === 'poza') {
    const when = item.nextReturnAt
      ? new Date(item.nextReturnAt).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' })
      : null
    return (
      <p className="gg-detail__rot is-out">
        <GGIcon group="fun" name="hourglass" size={16} /> Dziś poza rotacją. {returnLabel(item)}{when ? ` (ok. ${when})` : ''}.
      </p>
    )
  }
  const leaves = resetAt ? leavesLabel(item, resetAt) : null
  return (
    <p className={cn('gg-detail__rot', leaves === 'Ostatni dzień' && 'is-hot')}>
      <GGIcon group="fun" name="hourglass" size={16} /> W sklepie dziś{leaves ? ` · ${leaves}` : ''}
    </p>
  )
}

function SideActions({ item, shop, onGift }: { item: ShopItem; shop: ShopState; onGift: (item: ShopItem) => void }) {
  if (shop.guest) return null
  const wished = shop.wishlistIds.has(item.id)
  const canWish = !(item.owned && isOneOff(item))
  const canGift = !item.isDailyFree && item.rotation !== 'poza'
  if (!canWish && !canGift) return null
  return (
    <div className="gg-detail__side">
      {canWish && (
        <button
          type="button"
          className={cn(BTN, 'gg-shop-btn--quiet')}
          aria-pressed={wished}
          onClick={() => { void shop.toggleWishlist(item) }}
        >
          <GGIcon group="ui" name="heart" size={16} className={wished ? '' : 'opacity-40'} />
          {wished ? 'Na liście życzeń' : 'Na listę życzeń'}
        </button>
      )}
      {canGift && (
        <button type="button" className={cn(BTN, 'gg-shop-btn--quiet')} onClick={() => onGift(item)}>
          <GGIcon group="fun" name="gift" size={16} /> Podaruj
        </button>
      )}
    </div>
  )
}

// ── One item ────────────────────────────────────────────────────────────────

/**
 * Everything about one item: the try-on with it applied, what it is, when it
 * is in the shop, and the one action that fits (buy, claim, equip, take off).
 * Buying goes through ConfirmBox first. Reset it per item with a `key`.
 */
export function ItemDetail({
  item,
  shop,
  compact = false,
  startConfirm = false,
  onGift,
}: {
  item: ShopItem
  shop: ShopState
  compact?: boolean
  startConfirm?: boolean
  onGift: (item: ShopItem) => void
}) {
  const [confirming, setConfirming] = useState(startConfirm && !shop.guest)
  const busyBuy = shop.busy === `item:${item.id}`
  const busyEquip = shop.busy === `equip:${item.id}`
  const price = effectivePrice(item)
  const priceObj: Price = { coins: item.currency === 'coins' ? price : 0, gems: item.currency === 'gems' ? price : 0 }
  const out = item.rotation === 'poza'
  const ownedOneOff = item.owned && isOneOff(item)
  const locked = !shop.guest && item.isLocked && !item.owned
  const reqs = requirementLabels(item)
  const stats = shop.userStats
  const dependency = item.requiresItemId != null ? shop.items.find((i) => i.id === item.requiresItemId) : null
  const dependencyMissing = !shop.guest && item.requiresItemId != null && !(dependency?.owned)
  const font = item.category === 'font' ? SEASON_FONTS.find((f) => f.name === item.name) : null
  const missing = shortfall(priceObj, shop.balance)

  // Same order and wording as requirementLabels(), each with whether it is met.
  const reqChecks: [need: number, have: number][] = [
    [item.requiredLevel, stats?.level ?? 0],
    [item.requiredGamesPlayed, stats?.gamesPlayed ?? 0],
    [item.requiredTotalScore, stats?.totalScore ?? 0],
    [item.requiredDailyStreak, stats?.dailyStreak ?? 0],
    [item.requiredAccountAgeDays, stats?.accountAgeDays ?? 0],
  ]
  const reqMet = reqChecks.filter(([need]) => need > 0).map(([need, have]) => have >= need)
  const reqRows = reqs.map((label, i) => ({ label, met: reqMet[i] ?? false }))

  let action: React.ReactNode
  if (shop.guest) {
    action = (
      <div className="flex flex-col gap-2">
        <GuestBuyCTA className="w-full rotate-0" label={item.isDailyFree ? 'Zaloguj się, aby odebrać' : 'Zaloguj się, aby kupić'} />
        <p className="gg-detail__note">Konto jest darmowe, a monety i gemy zdobywasz, grając.</p>
      </div>
    )
  } else if (confirming && !ownedOneOff) {
    action = (
      <ConfirmBox
        title={item.name}
        price={priceObj}
        balance={shop.balance}
        busy={busyBuy}
        onCancel={() => setConfirming(false)}
        onConfirm={async () => {
          const ok = await shop.buy(item)
          if (ok) setConfirming(false)
        }}
      />
    )
  } else if (item.isDailyFree) {
    action = (
      <button
        type="button"
        className={cn(BTN, 'gg-shop-btn--go w-full')}
        disabled={item.dailyFreeClaimed || busyBuy}
        onClick={() => { void shop.claim(item) }}
      >
        {busyBuy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <GGIcon group="fun" name="gift" size={18} />}
        {item.dailyFreeClaimed ? 'Odebrane dziś' : 'Odbierz za darmo'}
      </button>
    )
  } else if (ownedOneOff) {
    if (isEquippable(item.category)) {
      action = item.isEquipped ? (
        <div className="flex flex-col gap-2">
          <p className="gg-detail__worn"><GGIcon group="fun" name="checkmark" size={18} /> Masz to na sobie</p>
          <button type="button" className={cn(BTN, 'gg-shop-btn--ghost w-full')} disabled={busyEquip} onClick={() => { void shop.unequip(item) }}>
            {busyEquip && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Zdejmij
          </button>
        </div>
      ) : (
        <button type="button" className={cn(BTN, 'gg-shop-btn--go w-full')} disabled={busyEquip} onClick={() => { void shop.equip(item) }}>
          {busyEquip ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <GGIcon group="fun" name="checkmark" size={18} />}
          Załóż
        </button>
      )
    } else if (item.category === 'sticker') {
      action = <p className="gg-detail__worn"><GGIcon group="fun" name="checkmark" size={18} /> W kolekcji. Naklejki się nie zakłada: wysyłasz je na czacie.</p>
    } else {
      action = <p className="gg-detail__worn"><GGIcon group="fun" name="checkmark" size={18} /> {item.category === 'unlock' ? 'Odblokowane' : 'Masz to'}</p>
    }
  } else if (out) {
    action = (
      <button type="button" className={cn(BTN, 'gg-shop-btn--off w-full')} disabled>
        <GGIcon group="fun" name="hourglass" size={18} /> {returnLabel(item)}
      </button>
    )
  } else if (locked) {
    action = (
      <button type="button" className={cn(BTN, 'gg-shop-btn--off w-full')} disabled>
        <GGIcon group="object" name="lock" size={18} /> Wymaga: {reqs.join(', ')}
      </button>
    )
  } else if (dependencyMissing) {
    action = (
      <button type="button" className={cn(BTN, 'gg-shop-btn--off w-full')} disabled>
        <GGIcon group="object" name="lock" size={18} /> Najpierw kup: {dependency?.name ?? 'wymagany przedmiot'}
      </button>
    )
  } else {
    action = (
      <div className="gg-detail__buy">
        <PriceTag amount={price} currency={item.currency} was={item.onSale ? item.originalPrice : null} size="lg" />
        <button
          type="button"
          className={cn(BTN, 'gg-shop-btn--buy flex-1')}
          disabled={busyBuy || !!missing}
          onClick={() => setConfirming(true)}
        >
          <GGIcon group="object" name="shopping-cart" size={18} />
          {missing ? missing : isConsumable(item) && item.quantity > 0 ? `Kup jeszcze (masz ${item.quantity})` : 'Kup'}
        </button>
      </div>
    )
  }

  return (
    <div className={cn('gg-detail', compact && 'gg-detail--compact')}>
      {canTryOn(item.category) ? (
        <TryOn key={item.id} me={shop.me} base={shop.baseLook} pieces={[toPiece(item)]} compact={compact} />
      ) : (
        <div className="gg-detail__art gg-graph">
          <ShopItemArt item={item} me={shop.me} box={compact ? 120 : 150} />
        </div>
      )}

      <div className="gg-detail__body">
        <div className="flex flex-wrap items-center gap-1.5">
          <RarityTape rarity={rarityKey(item.rarity)} />
          <span className="gg-shop-label">{categoryLabel(item)}</span>
          {item.isNew && <ShopBadge tone="pink">Nowość</ShopBadge>}
          {item.onSale && item.salePercent > 0 && !out && <ShopBadge tone="yellow">-{item.salePercent}% dziś</ShopBadge>}
        </div>
        <h2 className="gg-detail__name">{item.name}</h2>
        {item.description && <p className="gg-detail__desc">{item.description}</p>}
        <RotationLine item={item} resetAt={shop.resetAt} />
        {item.passLevel != null && shop.newSeason && (
          <p className="gg-detail__pass">
            <GGIcon group="fun" name="trophy" size={16} /> Też w karnecie: {shop.newSeason.label}, poziom <GGNum>{item.passLevel}</GGNum>
          </p>
        )}
        {font && !font.polish && (
          <p className="gg-detail__note">Ten krój nie ma polskich liter: ą, ę, ł i reszta rysują się zapasowym krojem.</p>
        )}

        {reqRows.length > 0 && !item.owned && (
          <ul className="gg-detail__reqs" aria-label="Wymagania">
            {reqRows.map((r) => (
              <li key={r.label} className={cn(!shop.guest && r.met && 'is-met')}>
                <GGIcon group={shop.guest ? 'object' : 'fun'} name={shop.guest ? 'lock' : r.met ? 'checkmark' : 'cross'} size={16} />
                {r.label}
              </li>
            ))}
          </ul>
        )}

        <div className="gg-detail__action">{action}</div>
        {!confirming && <SideActions item={item} shop={shop} onGift={onGift} />}
      </div>
    </div>
  )
}

// ── One bundle ──────────────────────────────────────────────────────────────

/** A bundle: the try-on wearing every piece, the pieces, the saving and the buy. */
export function BundleDetail({
  bundle,
  shop,
  compact = false,
  startConfirm = false,
}: {
  bundle: ShopBundle
  shop: ShopState
  compact?: boolean
  startConfirm?: boolean
}) {
  const [confirming, setConfirming] = useState(startConfirm && !shop.guest && !bundle.ownedAll)
  const busy = shop.busy === `bundle:${bundle.id}`
  const saving: Price = {
    coins: Math.max(0, bundle.fullPrice.coins - bundle.price.coins),
    gems: Math.max(0, bundle.fullPrice.gems - bundle.price.gems),
  }
  const hasSaving = saving.coins > 0 || saving.gems > 0
  const missing = shortfall(bundle.price, shop.balance)
  const owned = bundle.items.filter((i) => i.owned).length

  let action: React.ReactNode
  if (shop.guest) {
    action = <GuestBuyCTA className="w-full rotate-0" label="Zaloguj się, aby kupić zestaw" />
  } else if (bundle.ownedAll) {
    action = <p className="gg-detail__worn"><GGIcon group="fun" name="checkmark" size={18} /> Masz cały zestaw</p>
  } else if (confirming) {
    action = (
      <ConfirmBox
        title={bundle.name}
        price={bundle.price}
        balance={shop.balance}
        busy={busy}
        onCancel={() => setConfirming(false)}
        onConfirm={async () => {
          const ok = await shop.buyBundle(bundle)
          if (ok) setConfirming(false)
        }}
      />
    )
  } else {
    action = (
      <button type="button" className={cn(BTN, 'gg-shop-btn--buy w-full')} disabled={busy || !!missing} onClick={() => setConfirming(true)}>
        <GGIcon group="object" name="shopping-cart" size={18} />
        {missing ?? (owned > 0 ? `Dokup brakujące (${bundle.missingCount})` : 'Kup zestaw')}
      </button>
    )
  }

  return (
    <div className={cn('gg-detail', compact && 'gg-detail--compact')}>
      <TryOn key={bundle.id} me={shop.me} base={shop.baseLook} pieces={bundle.items.map(toPiece)} compact={compact} />
      <div className="gg-detail__body">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="gg-shop-label">Zestaw · {bundle.items.length} {plural(bundle.items.length, 'przedmiot', 'przedmioty', 'przedmiotów')}</span>
          {bundle.discountPercent > 0 && <ShopBadge tone="yellow">-{bundle.discountPercent}%</ShopBadge>}
        </div>
        <h2 className="gg-detail__name"><span aria-hidden>{bundle.icon} </span>{bundle.name}</h2>
        <p className="gg-detail__desc">{bundle.description}</p>

        <ul className="gg-bundle-list">
          {bundle.items.map((i) => (
            <li key={i.id} className={cn(i.owned && 'is-owned')}>
              <ItemArt item={i} size={48} wide={false} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-ui text-sm font-bold">{i.name}</span>
                <span className="gg-shop-label">{categoryLabel(i)}</span>
              </span>
              {i.owned ? <span className="gg-shop-state gg-shop-state--own">Masz</span> : <PriceTag amount={i.price} currency={i.currency} size="sm" />}
            </li>
          ))}
        </ul>

        {!bundle.ownedAll && (
          <div className="gg-bundle-sum">
            <div className="flex items-center justify-between gap-2">
              <span className="gg-shop-label">Za zestaw</span>
              <DualPrice price={bundle.price} was={hasSaving ? bundle.fullPrice : null} />
            </div>
            {hasSaving ? (
              <p className="gg-bundle-sum__save">
                Oszczędzasz{' '}
                {[saving.coins > 0 && `${fmt(saving.coins)} ${currencyWord('coins', saving.coins)}`, saving.gems > 0 && `${fmt(saving.gems)} ${currencyWord('gems', saving.gems)}`]
                  .filter(Boolean)
                  .join(' i ')}
              </p>
            ) : (
              <p className="gg-detail__note">Zniżka {bundle.maxDiscountPercent}% działa, gdy brakuje ci co najmniej dwóch rzeczy z zestawu.</p>
            )}
            {owned > 0 && <p className="gg-detail__note">Płacisz tylko za to, czego jeszcze nie masz ({owned} z {bundle.items.length} już masz).</p>}
          </div>
        )}

        <div className="gg-detail__action">{action}</div>
      </div>
    </div>
  )
}
