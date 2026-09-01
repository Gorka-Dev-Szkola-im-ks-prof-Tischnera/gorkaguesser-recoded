'use client'

import Image from 'next/image'
import { Loader2 } from 'lucide-react'
import { GGButton, GGGrain, GGIcon, GGNum, GG_RARITY } from '@/components/gg'
import { ggArt } from '@/lib/ggAssets'
import { GuestBuyCTA, GuestHeart } from '@/features/shop/GuestCTAs'
import { effectivePrice, rarityKey } from '@/features/shop/shopCatalog'
import { CountdownBadge, CurrencyIcon } from '@/features/shop/shopUi'
import type { ShopItem } from '@/features/shop/types'

interface Props {
  item: ShopItem
  guest: boolean
  buying: number | null
  wishlistIds: Set<number>
  setPreviewItem: (item: ShopItem) => void
  openModal: (item: ShopItem, confirm?: boolean) => void
  openGift: (item: ShopItem) => void
  toggleWishlist: (e: React.MouseEvent, item: ShopItem) => void
}

/**
 * The hero/spotlight card for the current super-category's featured item —
 * grain background, floating art with discount splotch, wishlist heart, buy CTA.
 */
export default function FeaturedItemBanner({ item: featured, guest, buying, wishlistIds, setPreviewItem, openModal, openGift, toggleWishlist }: Props) {
  return (
    <div
      className="relative -rotate-[0.3deg] cursor-pointer overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[#0d060f] shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)]"
      onClick={() => setPreviewItem(featured)}
    >
      <GGGrain colors={['#FF5B24', '#FFC303', '#E91E63']} back="#0d060f" softness={0.8} intensity={0.6} grain={0.55} className="absolute inset-0" />
      <span aria-hidden className="gg-dots pointer-events-none absolute inset-0 mix-blend-overlay opacity-45" />

      <div className="relative flex flex-col items-start gap-6 p-6 sm:flex-row sm:items-center sm:gap-7">
        {/* Art + discount splotch */}
        <div className="relative shrink-0">
          {featured.imageUrl ? (
            <Image
              src={featured.imageUrl}
              alt={featured.name}
              width={180}
              height={180}
              unoptimized
              className="h-auto w-[132px] object-contain sm:w-[168px]"
              style={{
                animation: 'ggfloat 4s ease-in-out infinite',
                filter: 'drop-shadow(2px 0 0 #fff) drop-shadow(-2px 0 0 #fff) drop-shadow(0 2px 0 #fff) drop-shadow(0 -2px 0 #fff) drop-shadow(6px 8px 0 rgb(0 0 0 / 0.4))',
              }}
            />
          ) : (
            <span className="block text-[96px] leading-none drop-shadow-[6px_8px_0_rgb(0_0_0_/_0.4)] sm:text-[124px]" style={{ animation: 'ggfloat 4s ease-in-out infinite' }}>
              {featured.icon}
            </span>
          )}
          {featured.onSale && featured.salePercent > 0 && (
            <span className="absolute -right-5 -top-3 flex h-[66px] w-[84px] rotate-[8deg] items-center justify-center">
              <span
                aria-hidden
                className="absolute inset-0 bg-[var(--gg-orange)]"
                style={{
                  WebkitMaskImage: `url('${ggArt('splotchGold')}')`,
                  maskImage: `url('${ggArt('splotchGold')}')`,
                  WebkitMaskSize: 'contain',
                  maskSize: 'contain',
                  WebkitMaskPosition: 'center',
                  maskPosition: 'center',
                  WebkitMaskRepeat: 'no-repeat',
                  maskRepeat: 'no-repeat',
                }}
              />
              <span className="relative font-display text-lg text-white" style={{ textShadow: '2px 2px 0 #0D0A12' }}>
                -{featured.salePercent}%
              </span>
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <span className="inline-block -rotate-2 border-2 border-[#141118] bg-[var(--gg-yellow)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[2px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
            {featured.isLimitedEdition ? 'Oferta limitowana' : featured.onSale ? 'Polecany — w promocji' : 'Polecany'}
            {featured.rarity !== 'common' && ` · ${GG_RARITY[rarityKey(featured.rarity)].label}`}
          </span>
          <h2 className="mt-2.5 font-display text-[clamp(1.5rem,3.2vw,2.25rem)] uppercase leading-[1.05] tracking-[1px] text-white" style={{ textShadow: '3px 3px 0 var(--gg-pink-deep)' }}>
            {featured.name}
          </h2>
          <p className="mt-1.5 line-clamp-1 font-ui text-sm text-[#FFE9F4]">{featured.description}</p>

          <div className="mt-4 flex flex-wrap items-center gap-4">
            <span className="inline-flex items-baseline gap-2.5">
              {featured.onSale && featured.originalPrice && (
                <span className="font-mono text-sm font-bold text-white/55 line-through">{featured.originalPrice}</span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <CurrencyIcon currency={featured.currency} size={20} />
                <GGNum className={`text-[28px] ${featured.currency === 'coins' ? 'text-[var(--gg-yellow)]' : 'text-[var(--gg-cyan)]'}`} style={{ textShadow: '2px 2px 0 rgb(0 0 0 / 0.4)' }}>
                  {effectivePrice(featured)}
                </GGNum>
              </span>
            </span>
            {guest ? (
              <span onClick={(e) => e.stopPropagation()}>
                <GuestBuyCTA />
              </span>
            ) : (
              <GGButton
                size="sm"
                disabled={featured.owned || buying === featured.id}
                onClick={(e) => { e.stopPropagation(); openModal(featured, !featured.owned) }}
              >
                {buying === featured.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {featured.owned ? 'Posiadasz' : 'Kup teraz'}
              </GGButton>
            )}
            {guest && <GuestHeart className="w-[34px] select-none drop-shadow-[2px_3px_0_rgb(0_0_0_/_0.4)] opacity-70" />}
            {!guest && !featured.owned && (
              <button
                onClick={(e) => toggleWishlist(e, featured)}
                title={wishlistIds.has(featured.id) ? 'Usuń z listy życzeń' : 'Dodaj do listy życzeń'}
                aria-pressed={wishlistIds.has(featured.id)}
                className="cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:-rotate-6 hover:scale-110"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ggArt('pixelHeart')}
                  alt="Lista życzeń"
                  draggable={false}
                  className={`w-[34px] select-none drop-shadow-[2px_3px_0_rgb(0_0_0_/_0.4)] ${wishlistIds.has(featured.id) ? '' : 'opacity-30'}`}
                />
              </button>
            )}
            {!guest && !featured.isDailyFree && (
              <button
                onClick={(e) => { e.stopPropagation(); openGift(featured) }}
                title={`Podaruj ${featured.name} znajomemu`}
                aria-label={`Podaruj ${featured.name} znajomemu`}
                className="inline-flex cursor-pointer items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_3px_0_rgb(0_0_0_/_0.4)] transition-transform duration-150 hover:-translate-y-0.5"
              >
                <GGIcon group="fun" name="gift" size={14} />
                Podaruj
              </button>
            )}
            {featured.isLimitedEdition && featured.limitedUntil && (
              <CountdownBadge until={featured.limitedUntil} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
