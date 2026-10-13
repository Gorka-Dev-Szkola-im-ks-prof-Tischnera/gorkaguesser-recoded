'use client'

import Image from 'next/image'
import { Loader2 } from 'lucide-react'
import { ThemePreviewMini } from '@/components/ThemePreviewCard'
import { getFontFamily } from '@/lib/shopFonts'
import TitleBadge from '@/components/TitleBadge'
import { UserAvatar } from '@/components/UserAvatar'
import { GuessPinDecor } from '@/components/guessPins'
import { GGCornerFlag, GGIcon, GGMeta, GGNum, GGRarityTape, ggStagger } from '@/components/gg'
import { ggArt } from '@/lib/ggAssets'
import { GuestHeart, GuestTileCTA } from '@/features/shop/GuestCTAs'
import { EQUIPPABLE_CATEGORIES } from '@/lib/equipCategory'
import { CATEGORY_LABELS, effectivePrice, isConsumable, rarityKey } from '@/features/shop/shopCatalog'
import { CountdownBadge, CurrencyIcon } from '@/features/shop/shopUi'
import type { Balance, ShopItem } from '@/features/shop/types'

interface Props {
  item: ShopItem
  idx: number
  guest: boolean
  balance: Balance
  buying: number | null
  wishlistIds: Set<number>
  toggleWishlist: (e: React.MouseEvent, item: ShopItem) => void
  handleClaim: (item: ShopItem) => void
  handleEquip: (item: ShopItem) => void
  openModal: (item: ShopItem, confirm?: boolean) => void
  openGift: (item: ShopItem) => void
}

/**
 * One catalogue grid tile: art well, rarity tape, corner flag priority logic,
 * wishlist heart, price row, and the buy/claim/equip/locked/unavailable
 * action button.
 */
export default function ShopItemCard({ item, idx, guest, balance, buying, wishlistIds, toggleWishlist, handleClaim, handleEquip, openModal, openGift }: Props) {
  const price = effectivePrice(item)
  const canAfford = item.currency === 'coins' ? balance.coins >= price : balance.gems >= price
  const unavailable = !item.inRotation
  const locked = !guest && item.isLocked && !item.owned

  // Build requirement tooltip text
  const lockReqs: string[] = []
  if (item.requiredLevel > 0) lockReqs.push(`Poziom ${item.requiredLevel}`)
  if (item.requiredGamesPlayed > 0) lockReqs.push(`${item.requiredGamesPlayed} gier`)
  if (item.requiredTotalScore > 0) lockReqs.push(`${item.requiredTotalScore.toLocaleString()} pkt`)
  if (item.requiredDailyStreak > 0) lockReqs.push(`Seria ${item.requiredDailyStreak} dni`)

  // One corner flag per card, in priority order — the design pins
  // exactly one badge to the top-left of a tile.
  const flag: { tone: 'pink' | 'lime' | 'yellow' | 'ink' | 'muted'; text: string } | null =
    unavailable ? { tone: 'muted', text: 'Wróci w rotacji' }
    : item.isDailyFree ? { tone: 'lime', text: 'Darmowy dziś' }
    : item.owned && !isConsumable(item) ? { tone: 'lime', text: item.isEquipped ? '★ Założone' : '✓ Posiadasz' }
    : isConsumable(item) && item.owned ? { tone: 'yellow', text: `x${item.quantity}` }
    : locked ? { tone: 'muted', text: lockReqs.length ? `🔒 ${lockReqs[0]}` : '🔒 Zablokowane' }
    : item.onSale && item.salePercent > 0 ? { tone: 'pink', text: `-${item.salePercent}% Wyprzedaż` }
    : item.isLimitedEdition ? { tone: 'ink', text: 'Limitowane' }
    : guest && item.isLocked && lockReqs.length ? { tone: 'muted', text: `Wymaga: ${lockReqs[0]}` }
    : null

  return (
    <div
      onClick={() => openModal(item)}
      style={ggStagger(idx)}
      className={`gg-surface gg-lift gg-stagger relative flex cursor-pointer flex-col overflow-hidden ${idx % 2 ? 'rotate-[0.4deg]' : '-rotate-[0.5deg]'} ${
        unavailable ? 'opacity-70 grayscale' : ''
      }`}
    >
      {flag && <GGCornerFlag tone={flag.tone}>{flag.text}</GGCornerFlag>}

      {/* Corner actions — wishlist heart, then "gift this to a friend".
          Gifting is deliberately NOT gated on owning the item: buying one for
          someone else has nothing to do with having one yourself. */}
      <div className="absolute right-2 top-2 z-[2] flex flex-col items-end gap-1.5">
        {guest && !unavailable && (
          <GuestHeart className="w-[28px] select-none opacity-30 drop-shadow-[1px_2px_0_var(--gg-shadow)]" />
        )}
        {!guest && !item.owned && !unavailable && (
          <button
            onClick={(e) => toggleWishlist(e, item)}
            title={wishlistIds.has(item.id) ? 'Usuń z listy życzeń' : 'Dodaj do listy życzeń'}
            aria-pressed={wishlistIds.has(item.id)}
            className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:-rotate-6 hover:scale-125"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ggArt('pixelHeart')}
              alt="Lista życzeń"
              draggable={false}
              className={`w-[28px] select-none drop-shadow-[1px_2px_0_var(--gg-shadow)] ${wishlistIds.has(item.id) ? '' : 'opacity-30'}`}
            />
          </button>
        )}
        {!guest && !item.isDailyFree && (
          <button
            onClick={(e) => { e.stopPropagation(); openGift(item) }}
            title={`Podaruj ${item.name} znajomemu`}
            aria-label={`Podaruj ${item.name} znajomemu`}
            className="cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] p-1 leading-none shadow-[2px_2px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5 hover:rotate-6"
          >
            <GGIcon group="fun" name="gift" size={16} />
          </button>
        )}
      </div>

      {/* Art well — graph paper */}
      <div className="gg-graph relative flex h-[150px] items-center justify-center overflow-hidden border-b-[3px] border-[var(--gg-edge)]">
        {item.category === 'avatar_frame' && !item.imageUrl ? (
          <UserAvatar username="A" size={96} frameEffect={item.frameEffect} />
        ) : item.category === 'title' ? (
          <div className="flex w-full items-center justify-center px-2">
            <TitleBadge name={item.name} icon={item.icon} effect={item.titleEffect} size="sm" />
          </div>
        ) : item.category === 'font' && !item.imageUrl ? (
          <span style={{ fontFamily: getFontFamily(item.name), fontSize: 64, color: 'var(--gg-ink)', fontWeight: 700, lineHeight: 1 }}>Aa</span>
        ) : item.category === 'profile_theme' && !item.imageUrl ? (
          <div className="h-[112px] w-[112px]"><ThemePreviewMini name={item.name} /></div>
        ) : item.category === 'guess_pin' && !item.imageUrl ? (
          /* The pin on its own effect, which is the pair the floor plan draws.
             46 px keeps the effect's box (2.6× the width) inside this well. */
          <span className="relative block" style={{ width: 46, height: 59 }}>
            <GuessPinDecor effect={item.pinEffect} width={46} height={59} />
            <Image src={ggArt('pinYou')} alt={item.name} width={46} height={59} className="relative block object-contain drop-shadow-[3px_4px_0_var(--gg-shadow)]" unoptimized />
          </span>
        ) : item.imageUrl ? (
          <Image src={item.imageUrl} alt={item.name} width={128} height={128} className="h-auto max-h-[118px] w-[112px] object-contain drop-shadow-[3px_4px_0_var(--gg-shadow)]" unoptimized />
        ) : (
          <span className="text-[76px] leading-none drop-shadow-[3px_4px_0_var(--gg-shadow)]">{item.icon}</span>
        )}
        {locked && !unavailable && (
          <span className="absolute bottom-1.5 right-1.5">
            <GGIcon group="object" name="lock" size={18} />
          </span>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col gap-1.5 p-3.5">
        <GGRarityTape rarity={rarityKey(item.rarity)} />
        <p className="font-ui text-[15px] font-bold leading-tight text-[var(--gg-ink)]">{item.name}</p>
        <GGMeta>{CATEGORY_LABELS[item.category] ?? item.category}</GGMeta>
        <p className="line-clamp-2 font-ui text-xs text-[var(--gg-meta)]">{item.description}</p>

        {/* Limited countdown */}
        {item.isLimitedEdition && item.limitedUntil && !unavailable && (
          <span className="mt-1"><CountdownBadge until={item.limitedUntil} /></span>
        )}

        {/* Price + actions */}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2" onClick={(e) => e.stopPropagation()}>
          {item.isDailyFree ? (
            <span className="inline-flex items-center gap-1.5">
              <GGIcon group="fun" name="gift" size={16} />
              <GGNum className="text-[17px] text-[var(--gg-lime)]">Gratis</GGNum>
            </span>
          ) : (
            <span className="inline-flex items-baseline gap-1.5">
              {item.onSale && item.originalPrice && (
                <span className="font-mono text-[10px] font-bold text-[var(--gg-meta)] line-through">{item.originalPrice}</span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <CurrencyIcon currency={item.currency} size={16} />
                <GGNum className={`text-[17px] ${item.currency === 'coins' ? 'text-[var(--gg-yellow)]' : 'text-[var(--gg-cyan)]'}`}>{price}</GGNum>
              </span>
            </span>
          )}

          <span className="flex-1" />

          {unavailable ? (
            <button disabled className="cursor-not-allowed border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-track)] px-2.5 py-[7px] font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
              Niedostępne
            </button>
          ) : guest ? (
            <GuestTileCTA />
          ) : locked ? (
            <button disabled title={lockReqs.join(' · ')} className="flex cursor-not-allowed items-center gap-1 border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-track)] px-2.5 py-[7px] font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
              {lockReqs[0] ?? 'Zablokowane'}
            </button>
          ) : item.isDailyFree ? (
            <button
              disabled={item.dailyFreeClaimed || buying === item.id}
              onClick={() => handleClaim(item)}
              className="inline-flex cursor-pointer items-center gap-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3.5 py-[7px] font-display text-[13px] uppercase tracking-[1px] text-[#141118] shadow-[2px_3px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {buying === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : item.dailyFreeClaimed ? 'Odebrano' : 'Odbierz'}
            </button>
          ) : item.owned && !isConsumable(item) ? (
            <button
              disabled={item.isEquipped || !EQUIPPABLE_CATEGORIES.includes(item.category)}
              onClick={() => handleEquip(item)}
              className="inline-flex cursor-pointer items-center gap-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3.5 py-[7px] font-display text-[13px] uppercase tracking-[1px] text-[#141118] shadow-[2px_3px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {item.isEquipped ? 'Założone' : 'Załóż'}
            </button>
          ) : (
            <button
              disabled={buying === item.id || !canAfford}
              onClick={(e) => { e.stopPropagation(); openModal(item, true) }}
              className="inline-flex cursor-pointer items-center gap-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3.5 py-[7px] font-display text-[13px] uppercase tracking-[1px] text-white shadow-[2px_3px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
            >
              {buying === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : !canAfford ? 'Za mało' : 'Kup'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
