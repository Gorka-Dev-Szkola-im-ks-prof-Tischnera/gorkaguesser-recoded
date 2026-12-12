'use client'

import { GGCurrencyIcon, GGIcon, GGNum, GGSkeleton } from '@/components/gg'
import { cn } from '@/lib/utils'
import { GuestBuyCTA } from '@/features/shop/GuestCTAs'
import { ShopItemArt } from '@/features/shop/ShopItemArt'
import { effectivePrice, fmt, isOneOff, leavesLabel, rarityKey, rarityRank, rarityStyle } from '@/features/shop/shopCatalog'
import { PriceTag, ShopBadge, useCountdown } from '@/features/shop/shopUi'
import type { ShopIdentity } from '@/features/shop/useShopData'
import type { Balance, ShopItem, ShopSeason } from '@/features/shop/types'

/** Shelf order on the strip: frames first, like the slots in lib/shopRotation.ts. */
const STRIP_ORDER = ['avatar_frame', 'title', 'profile_theme', 'name_style', 'font', 'sticker', 'guess_pin']

function stripSort(a: ShopItem, b: ShopItem): number {
  const free = (i: ShopItem) => (i.isDailyFree && !i.dailyFreeClaimed ? 0 : 1)
  const cat = (i: ShopItem) => {
    const n = STRIP_ORDER.indexOf(i.category)
    return n < 0 ? STRIP_ORDER.length : n
  }
  return free(a) - free(b) || Number(b.isNew) - Number(a.isNew) || cat(a) - cat(b) || rarityRank(b.rarity) - rarityRank(a.rarity)
}

/**
 * The top of the shop, on the dark wall every game screen sits on: the sign,
 * the season, the wallet (or a sign-in for a guest), then today's rotation as
 * a rail with a live countdown to the next one.
 */
export function ShopFront({
  guest,
  loading,
  balance,
  season,
  items,
  resetAt,
  me,
  selectedId,
  onOpen,
  onHover,
}: {
  guest: boolean
  loading: boolean
  balance: Balance
  season: ShopSeason | null
  items: ShopItem[]
  resetAt: string | null
  me: ShopIdentity | null
  selectedId: number | null
  onOpen: (item: ShopItem) => void
  onHover?: (item: ShopItem | null) => void
}) {
  const countdown = useCountdown(resetAt)
  const today = items.filter((i) => i.rotation === 'dzis').sort(stripSort)

  return (
    <section className="gg-shop-front" aria-labelledby="gg-shop-h">
      <div className="gg-shop-front__top">
        <div className="min-w-0">
          <h1 id="gg-shop-h" className="gg-shop-front__sign">Sklep</h1>
          {season && (
            <p className="gg-shop-front__season">
              <span>{season.label}</span>
              {/* A chip, not a "· " suffix: on a phone this wraps under the
                  label, and a separator dot would then lead the second line. */}
              {season.daysLeft != null && (
                <span className="gg-shop-front__days">{season.daysLeft === 1 ? 'ostatni dzień' : `${season.daysLeft} dni do końca`}</span>
              )}
              {season.preview && <span className="gg-shop-badge gg-shop-badge--cyan">Podgląd</span>}
            </p>
          )}
        </div>
        {guest ? (
          <GuestBuyCTA label="Zaloguj się" className="shrink-0" />
        ) : (
          <div className="gg-shop-wallet" aria-label="Twoje saldo">
            <span className="gg-shop-wallet__half gg-shop-wallet__half--coins">
              <GGCurrencyIcon kind="coins" size={20} />
              {loading ? <GGSkeleton width={44} height={16} /> : <GGNum>{fmt(balance.coins)}</GGNum>}
            </span>
            <span className="gg-shop-wallet__half gg-shop-wallet__half--gems">
              <GGCurrencyIcon kind="gems" size={18} />
              {loading ? <GGSkeleton width={28} height={16} /> : <GGNum>{fmt(balance.gems)}</GGNum>}
            </span>
          </div>
        )}
      </div>

      <div className="gg-shop-rot">
        <div className="gg-shop-rot__head">
          <h2 className="gg-shop-rot__title">Dziś w rotacji</h2>
          <span className="gg-shop-rot__clock" role="timer" aria-label={`Nowa rotacja za ${countdown}`}>
            <GGIcon group="fun" name="hourglass" size={16} />
            <span className="gg-shop-rot__clock-label">Nowa za</span>
            <GGNum>{countdown || '--:--:--'}</GGNum>
          </span>
        </div>

        {loading ? (
          <div className="gg-shop-rail" aria-hidden>
            {Array.from({ length: 5 }, (_, i) => <span key={i} className="gg-shop-tile gg-shop-tile--ghost" />)}
          </div>
        ) : today.length === 0 ? (
          <p className="gg-shop-rot__empty">Dzisiejsza półka jest pusta. Zajrzyj po północy.</p>
        ) : (
          <ul className="gg-shop-rail" aria-label="Przedmioty w dzisiejszej rotacji">
            {today.map((item, i) => {
              const r = rarityStyle(item.rarity)
              const leaves = resetAt ? leavesLabel(item, resetAt) : null
              const owned = item.owned && isOneOff(item)
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={cn('gg-shop-tile', `gg-rarity-${rarityKey(item.rarity)}`, selectedId === item.id && 'is-selected')}
                    style={{ '--gg-i': Math.min(i, 10), '--gg-rarity': r.bg } as React.CSSProperties}
                    aria-pressed={selectedId === item.id}
                    onClick={() => onOpen(item)}
                    onMouseEnter={onHover ? () => onHover(item) : undefined}
                    onMouseLeave={onHover ? () => onHover(null) : undefined}
                  >
                    <span className="gg-shop-tile__art">
                      <ShopItemArt item={item} me={me} box={88} />
                      {item.isNew && <ShopBadge tone="pink" className="gg-shop-tile__new">Nowość</ShopBadge>}
                    </span>
                    <span className="gg-shop-tile__name">{item.name}</span>
                    <span className="gg-shop-tile__foot">
                      {item.isEquipped ? (
                        <span className="gg-shop-state gg-shop-state--on">Założone</span>
                      ) : owned ? (
                        <span className="gg-shop-state gg-shop-state--own">{item.category === 'sticker' ? 'W kolekcji' : 'Masz'}</span>
                      ) : item.isDailyFree ? (
                        <span className="gg-shop-state gg-shop-state--own">{item.dailyFreeClaimed ? 'Odebrane' : 'Gratis'}</span>
                      ) : (
                        <PriceTag amount={effectivePrice(item)} currency={item.currency} was={item.onSale ? item.originalPrice : null} size="sm" />
                      )}
                    </span>
                    {leaves && <span className={cn('gg-shop-tile__leaves', leaves === 'Ostatni dzień' && 'is-hot')}>{leaves}</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
