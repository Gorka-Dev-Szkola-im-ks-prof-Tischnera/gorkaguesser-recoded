'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { motion, AnimatePresence } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { ThemePreviewFull } from '@/components/ThemePreviewCard'
import { getFontFamily } from '@/lib/shopFonts'
import TitleBadge from '@/components/TitleBadge'
import { UserAvatar } from '@/components/UserAvatar'
import { GuessPinDecor } from '@/components/guessPins'
import { GGButton, GGChip, GGIcon, GGMeta, GGNum, GGRarityTape } from '@/components/gg'
import { ggArt } from '@/lib/ggAssets'
import { GuestBuyCTA } from '@/features/shop/GuestCTAs'
import { EQUIPPABLE_CATEGORIES } from '@/lib/equipCategory'
import { CATEGORY_LABELS, effectivePrice, isConsumable, rarityKey, relativeTime } from '@/features/shop/shopCatalog'
import { CountdownBadge, CurrencyIcon } from '@/features/shop/shopUi'
import type { Balance, ShopItem, UserStats } from '@/features/shop/types'

export default function ItemPreviewModal({ item, onClose, onBuy, onClaim, onEquip, onGift, buying, balance, ownedItemIds, userStats, startConfirm, guest }: {
  item: ShopItem
  onClose: () => void
  onBuy: (item: ShopItem) => void
  onClaim: (item: ShopItem) => void
  onEquip: (item: ShopItem) => void
  onGift: (item: ShopItem) => void
  buying: number | null
  balance: Balance
  ownedItemIds: Set<number>
  userStats: UserStats | null
  startConfirm: boolean
  guest: boolean
}) {
  const [confirming, setConfirming] = useState(startConfirm && !guest)

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  const price = effectivePrice(item)
  const canAfford = item.currency === 'coins' ? balance.coins >= price : balance.gems >= price
  const dependencyMissing = !guest && item.requiresItemId !== null && !ownedItemIds.has(item.requiresItemId)
  const unavailable = !item.inRotation
  // Guests have no progression, so the API's isLocked is meaningless for them —
  // requirements are shown as information instead of a lock.
  const locked = !guest && item.isLocked && !item.owned
  const balanceAfter = (item.currency === 'coins' ? balance.coins : balance.gems) - price
  // Cosmetics that render their own live preview fill the well themselves —
  // no graph paper and no spray splotch underneath them.
  const livePreview =
    (item.category === 'profile_theme' || item.category === 'font' ||
     item.category === 'title' || item.category === 'avatar_frame' ||
     item.category === 'guess_pin') && !item.imageUrl

  const requirements = [
    item.requiredLevel > 0 && { label: `Poziom ${item.requiredLevel}`, met: (userStats?.level ?? 0) >= item.requiredLevel, current: `Twój: ${userStats?.level ?? '?'}` },
    item.requiredGamesPlayed > 0 && { label: `${item.requiredGamesPlayed} gier`, met: (userStats?.gamesPlayed ?? 0) >= item.requiredGamesPlayed, current: `Twoje: ${userStats?.gamesPlayed ?? '?'}` },
    item.requiredTotalScore > 0 && { label: `${item.requiredTotalScore.toLocaleString()} pkt`, met: (userStats?.totalScore ?? 0) >= item.requiredTotalScore, current: `Twoje: ${(userStats?.totalScore ?? 0).toLocaleString()}` },
    item.requiredDailyStreak > 0 && { label: `Seria ${item.requiredDailyStreak} dni`, met: (userStats?.dailyStreak ?? 0) >= item.requiredDailyStreak, current: `Twoja: ${userStats?.dailyStreak ?? '?'} dni` },
    item.requiredAccountAgeDays > 0 && { label: `Konto ${item.requiredAccountAgeDays}+ dni`, met: (userStats?.accountAgeDays ?? 0) >= item.requiredAccountAgeDays, current: `Twoje: ${userStats?.accountAgeDays ?? '?'} dni` },
  ].filter(Boolean) as { label: string; met: boolean; current: string }[]

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[rgb(11_7_19_/_0.78)]"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.92, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.92, opacity: 0, y: 20 }}
        transition={{ type: 'spring', duration: 0.4 }}
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto -rotate-[0.5deg] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.55)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Title bar */}
        <div className="gg-panel-head sticky top-0 z-20">
          <h2 className="font-display text-lg uppercase tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-pink)' }}>
            {item.name}
          </h2>
          <button
            onClick={onClose}
            aria-label="Zamknij"
            className="cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
          >
            ×
          </button>
        </div>

        {/* Art well */}
        <div className={`relative overflow-hidden border-b-[3px] border-[var(--gg-edge)] ${livePreview ? '' : 'gg-graph p-8 flex items-center justify-center min-h-[250px]'}`}>
          {!livePreview && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={ggArt('splotchGold')} alt="" aria-hidden draggable={false} className="pointer-events-none absolute -inset-x-[20%] -inset-y-[30%] w-[140%] select-none opacity-40" />
          )}
          <span className="absolute left-3 top-3 z-10">
            <GGRarityTape rarity={rarityKey(item.rarity)} />
          </span>
          {unavailable && (
            <span className="absolute right-3 top-3 z-10 gg-tape bg-[var(--gg-track)] text-[var(--gg-ink)]">
              Niedostępne
            </span>
          )}
          {!unavailable && item.onSale && item.salePercent > 0 && (
            <span className="absolute right-3 top-3 z-10 gg-tape bg-[var(--gg-pink)] text-white">
              -{item.salePercent}% Wyprzedaż
            </span>
          )}
          {item.isLimitedEdition && !unavailable && !item.onSale && (
            <span className="absolute right-3 top-3 z-10 gg-tape bg-[var(--gg-deep)] text-white">
              Limitowane
            </span>
          )}
          {item.category === 'avatar_frame' && !item.imageUrl ? (
            <div className="gg-graph relative w-full min-h-[250px] flex flex-col items-center justify-center gap-4">
              <UserAvatar username="A" size={116} frameEffect={item.frameEffect} />
              <GGMeta>Wygląd po założeniu</GGMeta>
            </div>
          ) : item.category === 'title' ? (
            <div className="gg-graph relative w-full min-h-[250px] flex flex-col items-center justify-center gap-4">
              <TitleBadge name={item.name} icon={item.icon} effect={item.titleEffect} size="md" />
              <GGMeta>Wygląd po założeniu</GGMeta>
            </div>
          ) : item.category === 'font' && !item.imageUrl ? (
            <div className="gg-graph relative w-full min-h-[250px] flex flex-col items-center justify-center gap-3">
              <span style={{ fontFamily: getFontFamily(item.name), fontSize: 96, lineHeight: 1, color: 'var(--gg-ink)' }}>Aa</span>
              <span style={{ fontFamily: getFontFamily(item.name), fontSize: 18, color: 'var(--gg-muted)' }}>Gorka Guesser</span>
            </div>
          ) : item.category === 'guess_pin' && !item.imageUrl ? (
            <div className="gg-graph relative w-full min-h-[250px] flex flex-col items-center justify-center gap-6">
              {/* The pin on its effect, at the size it is drawn in a round. */}
              <span className="relative block" style={{ width: 54, height: 69 }}>
                <GuessPinDecor effect={item.pinEffect} width={54} height={69} drop />
                <Image src={ggArt('pinYou')} alt={item.name} width={54} height={69} className="relative block object-contain drop-shadow-[3px_4px_0_var(--gg-shadow)]" unoptimized />
              </span>
              <GGMeta>Wygląd na planie budynku</GGMeta>
            </div>
          ) : item.category === 'profile_theme' && !item.imageUrl ? (
            <ThemePreviewFull name={item.name} />
          ) : item.imageUrl ? (
            <Image src={item.imageUrl} alt={item.name} width={220} height={220} className="relative max-h-[220px] w-auto object-contain drop-shadow-[5px_6px_0_var(--gg-shadow)]" unoptimized />
          ) : (
            <span className="relative text-[104px] leading-none">{item.icon}</span>
          )}
        </div>

        {/* Content — info view / confirm view */}
        <AnimatePresence mode="wait" initial={false}>
          {!confirming ? (
            <motion.div key="info" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.15 }} className="p-6 space-y-4">
              {/* Header */}
              <div>
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <GGMeta className="inline">{CATEGORY_LABELS[item.category] ?? item.category}</GGMeta>
                  {item.isDailyFree && (
                    <GGChip tone="lime" tilt><GGIcon group="fun" name="gift" size={12} /> Darmowy dziś</GGChip>
                  )}
                  {isConsumable(item) && item.owned && (
                    <GGChip tone="purple"><GGIcon group="ui" name="lightning-bolt" size={12} /> x{item.quantity}</GGChip>
                  )}
                </div>
                <p className="font-ui text-sm leading-relaxed text-[var(--gg-muted)]">{item.description}</p>
                {item.isLimitedEdition && item.limitedUntil && !unavailable && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <GGMeta className="inline">Oferta wygasa za</GGMeta>
                    <CountdownBadge until={item.limitedUntil} />
                  </div>
                )}
              </div>

              {/* Alerts */}
              {dependencyMissing && (
                <div className="flex items-center gap-2 border-2 border-dashed border-[var(--gg-pink)] px-3 py-2.5 font-ui text-sm text-[var(--gg-pink)]">
                  <GGIcon group="object" name="lock" size={16} /><span>Wymaga wcześniejszego zakupu zależnego przedmiotu</span>
                </div>
              )}
              {unavailable && (
                <div className="flex items-center gap-2 border-2 border-dashed border-[var(--gg-sketch)] px-3 py-2.5 font-ui text-sm text-[var(--gg-muted)]">
                  <GGIcon group="fun" name="hourglass" size={16} /><span>Niedostępne — wróci w przyszłej rotacji</span>
                </div>
              )}

              {/* Requirements */}
              {requirements.length > 0 && (
                <div className="space-y-2 border-2 border-dashed border-[var(--gg-sketch)] p-3">
                  <GGMeta>Wymagania</GGMeta>
                  {requirements.map((req) => (
                    <div key={req.label} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {guest
                          ? <GGIcon group="object" name="lock" size={16} />
                          : <GGIcon group="fun" name={req.met ? 'checkmark' : 'cross'} size={16} />}
                        <span className={`font-ui text-sm ${!guest && req.met ? 'text-[var(--gg-ink)]' : 'text-[var(--gg-meta)]'}`}>{req.label}</span>
                      </div>
                      {!guest && <GGMeta className="inline shrink-0">{req.current}</GGMeta>}
                    </div>
                  ))}
                </div>
              )}

              {/* Last seen */}
              <div className="flex flex-wrap items-center gap-1.5">
                <GGMeta className="inline">{item.lastRotatedAt ? `W rotacji: ${relativeTime(item.lastRotatedAt)}` : 'Jeszcze nie było w sklepie'}</GGMeta>
                {item.lastSaleAt && <><span className="text-[var(--gg-rule)]">·</span><GGMeta className="inline">Wyprzedaż: {relativeTime(item.lastSaleAt)}</GGMeta></>}
              </div>

              {/* Price */}
              {!item.isDailyFree && !unavailable && !locked && (
                <div className="flex items-center justify-between gap-3 border-t-2 border-dashed border-[var(--gg-rule)] pt-3">
                  <GGMeta className="inline">Cena</GGMeta>
                  <div className="flex items-baseline gap-3">
                    {item.onSale && item.originalPrice && (
                      <span className="font-mono text-sm font-bold text-[var(--gg-meta)] line-through">{item.originalPrice}</span>
                    )}
                    <span className="flex items-center gap-1.5">
                      <CurrencyIcon currency={item.currency} size={20} />
                      <GGNum className={`text-2xl ${item.currency === 'coins' ? 'text-[var(--gg-yellow)]' : 'text-[var(--gg-cyan)]'}`}>{price}</GGNum>
                    </span>
                  </div>
                </div>
              )}

              {/* Action button */}
              <div className="pt-1">
                {unavailable ? (
                  <button disabled className="w-full cursor-not-allowed border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-track)] py-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">Niedostępne</button>
                ) : guest ? (
                  <div className="space-y-2">
                    <GuestBuyCTA className="w-full rotate-0" label={item.isDailyFree ? 'Zaloguj się, aby odebrać' : 'Zaloguj się, aby kupić'} />
                    <p className="text-center font-ui text-xs text-[var(--gg-meta)]">
                      Konto jest darmowe — monety zdobywasz, grając.
                    </p>
                  </div>
                ) : locked ? (
                  <button disabled className="flex w-full cursor-not-allowed items-center justify-center gap-2 border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-track)] py-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
                    <GGIcon group="object" name="lock" size={15} /> Zablokowane
                  </button>
                ) : item.isDailyFree ? (
                  <GGButton disabled={item.dailyFreeClaimed || buying === item.id} onClick={() => onClaim(item)} size="sm" className="w-full rotate-0 bg-[var(--gg-lime)] text-[#141118]" style={{ textShadow: 'none' }}>
                    {buying === item.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="fun" name="gift" size={17} />}
                    {item.dailyFreeClaimed ? 'Już odebrano dziś' : 'Odbierz za darmo'}
                  </GGButton>
                ) : item.owned && !isConsumable(item) ? (
                  <GGButton disabled={item.isEquipped || !EQUIPPABLE_CATEGORIES.includes(item.category)} onClick={() => onEquip(item)} size="sm" className="w-full rotate-0 bg-[var(--gg-lime)] text-[#141118]" style={{ textShadow: 'none' }}>
                    {item.isEquipped ? '✓ Założone' : 'Załóż'}
                  </GGButton>
                ) : (
                  <GGButton disabled={buying === item.id || !canAfford || dependencyMissing} onClick={() => setConfirming(true)} size="sm" className="w-full rotate-0">
                    <GGIcon group="object" name="shopping-cart" size={17} />
                    {!canAfford ? 'Za mało środków' : isConsumable(item) && item.owned ? `Kup jeszcze (x${item.quantity})` : 'Kup teraz'}
                  </GGButton>
                )}

                {/* Gift. Offered next to every other action, including on an
                    item you already own — what you have has nothing to do with
                    what you can buy for a friend. */}
                {!guest && !item.isDailyFree && (
                  <button
                    type="button"
                    onClick={() => onGift(item)}
                    className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] py-2.5 font-display text-[14px] uppercase tracking-[1px] text-[#141118] shadow-[3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5"
                  >
                    <GGIcon group="fun" name="gift" size={17} />
                    Podaruj znajomemu
                  </button>
                )}
              </div>
            </motion.div>
          ) : (
            <motion.div key="confirm" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.15 }} className="p-6 space-y-5">
              <div className="text-center space-y-1">
                <GGMeta>Potwierdź zakup</GGMeta>
                <p className="font-display text-lg uppercase tracking-[1px] text-[var(--gg-ink)]">{item.name}</p>
              </div>

              <div className="space-y-3 border-2 border-dashed border-[var(--gg-sketch)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <GGMeta className="inline">Cena</GGMeta>
                  <div className="flex items-baseline gap-2">
                    {item.onSale && item.originalPrice && <span className="font-mono text-sm font-bold text-[var(--gg-meta)] line-through">{item.originalPrice}</span>}
                    <span className="flex items-center gap-1.5">
                      <CurrencyIcon currency={item.currency} size={16} />
                      <GGNum className={`text-xl ${item.currency === 'coins' ? 'text-[var(--gg-yellow)]' : 'text-[var(--gg-cyan)]'}`}>{price}</GGNum>
                    </span>
                  </div>
                </div>
                {canAfford && (
                  <div className="flex items-center justify-between gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-3">
                    <GGMeta className="inline">Saldo po zakupie</GGMeta>
                    <span className="flex items-center gap-1.5">
                      <CurrencyIcon currency={item.currency} size={14} />
                      <GGNum className="text-base text-[var(--gg-ink)]">{Math.max(0, balanceAfter).toLocaleString()}</GGNum>
                    </span>
                  </div>
                )}
                {!canAfford && <p className="text-center font-ui text-xs font-bold text-[var(--gg-pink)]">Za mało {item.currency === 'coins' ? 'monet' : 'gemów'}</p>}
              </div>

              <div className="flex items-center justify-end gap-3">
                <GGButton variant="ghost" size="sm" onClick={() => setConfirming(false)}>
                  Anuluj
                </GGButton>
                <GGButton disabled={buying === item.id || !canAfford} onClick={() => onBuy(item)} size="sm">
                  {buying === item.id && <Loader2 className="h-4 w-4 animate-spin" />}
                  Tak, kup
                </GGButton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  )
}
