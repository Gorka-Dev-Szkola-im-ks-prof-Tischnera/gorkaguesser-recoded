'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import Image from 'next/image'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { ThemePreviewMini, ThemePreviewFull } from '@/components/ThemePreviewCard'
import { getFontFamily } from '@/lib/shopFonts'
import TitleBadge from '@/components/TitleBadge'
import { UserAvatar } from '@/components/UserAvatar'
import {
  GGButton, GGChip, GGCornerFlag, GGCurrencyIcon, GGEmptyState, GGGrain, GGHeading,
  GGIcon, GGMeta, GGNum, GGRarityTape, GGSurface, GG_RARITY, ggTabClass, type GGRarity,
} from '@/components/gg'
import { ggArt } from '@/lib/ggAssets'
import AdBanner from '@/components/ads/AdBanner'
import { adSlot } from '@/lib/adSlots'

interface ShopItem {
  id: number
  name: string
  description: string
  icon: string
  imageUrl: string | null
  category: string
  itemType: string
  rarity: string
  isPermanent: boolean
  isLimitedEdition: boolean
  limitedUntil: string | null
  price: number
  currency: string
  onSale: boolean
  salePercent: number
  originalPrice: number | null
  saleEndsAt: string | null
  stock: number
  isDailyFree: boolean
  requiresItemId: number | null
  particleColor: string | null
  particleImageUrl: string | null
  titleEffect: string | null
  frameEffect: string | null
  requiredLevel: number
  requiredGamesPlayed: number
  requiredTotalScore: number
  requiredDailyStreak: number
  requiredAccountAgeDays: number
  lastRotatedAt: string | null
  lastSaleAt: string | null
  isLocked: boolean
  inRotation: boolean
  owned: boolean
  quantity: number
  isEquipped: boolean
  dailyFreeClaimed: boolean
}

/** The repo's rarity keys map 1:1 onto the design system's rarity tape. */
const RARITY_KEYS = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'limited'] as const

/**
 * Guests browse the whole catalogue — rotation, prices, rarity — but every
 * action (buy / equip / wishlist) funnels into one die-cut CTA instead of
 * firing a request that would only come back 401.
 */
const LOGIN_HREF = '/login?callbackUrl=/shop'

function GuestBuyCTA({ label = 'Zaloguj się, aby kupić', className = '' }: { label?: string; className?: string }) {
  return (
    <GGButton as={Link} href={LOGIN_HREF} size="sm" className={`no-underline ${className}`}>
      <GGIcon group="object" name="lock" size={16} />
      {label}
    </GGButton>
  )
}

/** Card-sized twin of the CTA — sits in the price row of a grid tile. */
function GuestTileCTA() {
  return (
    <Link
      href={LOGIN_HREF}
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3.5 py-[7px] font-display text-[13px] uppercase tracking-[1px] text-white no-underline shadow-[2px_3px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5"
      style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
    >
      Zaloguj się
    </Link>
  )
}

/** Wishlist heart for guests — a link to the login wall, never a 401. */
function GuestHeart({ className }: { className: string }) {
  return (
    <Link
      href={LOGIN_HREF}
      onClick={(e) => e.stopPropagation()}
      title="Zaloguj się, aby dodać do listy życzeń"
      aria-label="Zaloguj się, aby dodać do listy życzeń"
      className="cursor-pointer transition-transform duration-150 hover:-rotate-6 hover:scale-110"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ggArt('pixelHeart')} alt="" aria-hidden draggable={false} className={className} />
    </Link>
  )
}

function rarityKey(rarity: string): GGRarity {
  return (rarity in GG_RARITY ? rarity : 'common') as GGRarity
}

interface UserStats { level: number; gamesPlayed: number; totalScore: number; dailyStreak: number; accountAgeDays: number }
interface ShopData { items: ShopItem[]; resetAt: string; userStats: UserStats }
interface Balance { coins: number; gems: number }

const CATEGORY_LABELS: Record<string, string> = {
  all:           'Wszystko',
  avatar_frame:  'Ramki avatara',
  profile_theme: 'Motywy profilu',
  font:          'Czcionki',
  boost:         'Konsumable',
  consumable:    'Konsumable',
  cosmetic:      'Kosmetyki',
  title:         'Tytuły',
  unlock:        'Odblokowania',
  features:      'Funkcje',
}

const SUPER_CATS = [
  { key: 'all',        label: 'Wszystko',   match: null },
  { key: 'funkcje',    label: 'Funkcje',    match: ['unlock', 'features'] },
  { key: 'profil',     label: 'Profil',     match: ['avatar_frame', 'profile_theme', 'font'] },
  { key: 'tytuły',     label: 'Tytuły',     match: ['title'] },
  { key: 'konsumable', label: 'Konsumable', match: ['boost', 'consumable'] },
] as const

function superCatItems(key: string, items: ShopItem[]) {
  const sc = SUPER_CATS.find((s) => s.key === key)
  if (!sc || !sc.match) return items
  return items.filter((i) => (sc.match as readonly string[]).includes(i.category))
}

function effectivePrice(item: ShopItem) {
  return item.onSale ? Math.round(item.price * (1 - item.salePercent / 100)) : item.price
}

function isConsumable(item: ShopItem) {
  return item.itemType === 'consumable' || item.category === 'boost'
}

function useCountdown(targetIso: string) {
  const [timeLeft, setTimeLeft] = useState('')
  useEffect(() => {
    function update() {
      const diff = new Date(targetIso).getTime() - Date.now()
      if (diff <= 0) { setTimeLeft('Wygasło'); return }
      const h = Math.floor(diff / 3600000)
      const m = Math.floor((diff % 3600000) / 60000)
      const s = Math.floor((diff % 60000) / 1000)
      setTimeLeft(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`)
    }
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [targetIso])
  return timeLeft
}

function CountdownBadge({ until }: { until: string }) {
  const t = useCountdown(until)
  return (
    <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-0.5 font-mono text-[10px] font-bold tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
      <GGIcon group="fun" name="hourglass" size={12} /> {t}
    </span>
  )
}

function CurrencyIcon({ currency, size = 14 }: { currency: string; size?: number }) {
  return <GGCurrencyIcon kind={currency === 'coins' ? 'coins' : 'gems'} size={size} />
}

function FilterSection({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div>
      <button
        onClick={onToggle}
        aria-expanded={open}
        className="mb-2 flex w-full cursor-pointer items-center justify-between py-1 font-mono text-[9px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)] transition-colors hover:text-[var(--gg-pink)]"
      >
        {title}
        <span aria-hidden className="font-mono text-[11px] leading-none">{open ? '−' : '+'}</span>
      </button>
      {open && children}
    </div>
  )
}

function relativeTime(iso: string | null): string {
  if (!iso) return 'Nigdy'
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days === 0) return 'Dziś'
  if (days === 1) return 'Wczoraj'
  if (days < 7) return `${days} dni temu`
  if (days < 30) return `${Math.floor(days / 7)} tyg. temu`
  return `${Math.floor(days / 30)} mies. temu`
}

function ItemPreviewModal({ item, onClose, onBuy, onClaim, onEquip, buying, balance, ownedItemIds, userStats, startConfirm, guest }: {
  item: ShopItem
  onClose: () => void
  onBuy: (item: ShopItem) => void
  onClaim: (item: ShopItem) => void
  onEquip: (item: ShopItem) => void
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
     item.category === 'title' || item.category === 'avatar_frame') && !item.imageUrl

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
                  <GGButton disabled={item.isEquipped || !['avatar_frame', 'profile_theme', 'title', 'font'].includes(item.category)} onClick={() => onEquip(item)} size="sm" className="w-full rotate-0 bg-[var(--gg-lime)] text-[#141118]" style={{ textShadow: 'none' }}>
                    {item.isEquipped ? '✓ Założone' : 'Załóż'}
                  </GGButton>
                ) : (
                  <GGButton disabled={buying === item.id || !canAfford || dependencyMissing} onClick={() => setConfirming(true)} size="sm" className="w-full rotate-0">
                    <GGIcon group="object" name="shopping-cart" size={17} />
                    {!canAfford ? 'Za mało środków' : isConsumable(item) && item.owned ? `Kup jeszcze (x${item.quantity})` : 'Kup teraz'}
                  </GGButton>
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

export default function ShopPage() {
  const router = useRouter()
  const { data: session, status } = useSession()
  // `status` settles on 'authenticated' | 'unauthenticated'; guests get the full
  // catalogue with every action swapped for a login CTA.
  const guest = status === 'unauthenticated'
  const [shopData, setShopData] = useState<ShopData | null>(null)
  const [balance, setBalance] = useState<Balance>({ coins: 0, gems: 0 })
  const [loading, setLoading] = useState(true)
  const [buying, setBuying] = useState<number | null>(null)
  const [superCat, setSuperCat] = useState('all')
  const [category, setCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [filterRarity, setFilterRarity] = useState('all')
  const [filterCurrency, setFilterCurrency] = useState('all')
  const [filterMinPrice, setFilterMinPrice] = useState('')
  const [filterMaxPrice, setFilterMaxPrice] = useState('')
  const [filterDiscount, setFilterDiscount] = useState(false)
  const [filterLimited, setFilterLimited] = useState(false)
  const [showUnavailable, setShowUnavailable] = useState(false)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const [wishlistIds, setWishlistIds] = useState<Set<number>>(new Set())
  const [previewItem, setPreviewItem] = useState<ShopItem | null>(null)
  const [modalStartConfirm, setModalStartConfirm] = useState(false)
  const [userStats, setUserStats] = useState<UserStats | null>(null)

  function openModal(item: ShopItem, confirm = false) {
    setPreviewItem(item)
    setModalStartConfirm(confirm)
  }
  // Collapsible sidebar sections
  const [openRarity, setOpenRarity] = useState(true)
  const [openWaluta, setOpenWaluta] = useState(true)
  const [openCena, setOpenCena] = useState(true)
  const [openDodatkowe, setOpenDodatkowe] = useState(false)

  // ESC key closes modal
  useEffect(() => {
    if (!previewItem) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setPreviewItem(null) }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [previewItem])

  const resetAt = shopData?.resetAt ?? new Date(Date.now() + 86400000).toISOString()
  const countdown = useCountdown(resetAt)

  // /api/shop is public; /api/profile and /api/wishlist stay behind auth, so a
  // guest never requests them — one failing fetch would empty the whole grid.
  const loadData = useCallback((authed: boolean) => {
    Promise.all([
      fetch('/api/shop').then((r) => r.json()).catch(() => null),
      authed ? fetch('/api/profile').then((r) => r.json()).catch(() => null) : Promise.resolve(null),
      authed ? fetch('/api/wishlist').then((r) => r.json()).catch(() => null) : Promise.resolve(null),
    ]).then(([sd, profileData, wishlistData]) => {
      if (sd && Array.isArray(sd.items)) {
        setShopData(sd)
        if (authed && sd.userStats) setUserStats(sd.userStats)
      }
      if (profileData) setBalance({ coins: profileData.coins ?? 0, gems: profileData.gems ?? 0 })
      if (Array.isArray(wishlistData)) {
        setWishlistIds(new Set(wishlistData.map((i: { id: number }) => i.id)))
      }
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (status === 'loading') return
    loadData(status === 'authenticated')
  }, [status, loadData])

  // Auto-refresh when the daily rotation resets
  useEffect(() => {
    if (!shopData?.resetAt) return
    const ms = new Date(shopData.resetAt).getTime() - Date.now()
    if (ms <= 0) return
    const id = setTimeout(() => loadData(status === 'authenticated'), ms + 1000)
    return () => clearTimeout(id)
  }, [shopData?.resetAt, loadData, status])

  const items = shopData?.items ?? []

  async function toggleWishlist(e: React.MouseEvent, item: ShopItem) {
    e.stopPropagation()
    if (!session) {
      router.push(LOGIN_HREF)
      return
    }
    const inWishlist = wishlistIds.has(item.id)
    if (inWishlist) {
      await fetch(`/api/wishlist/${item.id}`, { method: 'DELETE' })
      setWishlistIds((prev) => { const n = new Set(prev); n.delete(item.id); return n })
    } else {
      const res = await fetch(`/api/wishlist/${item.id}`, { method: 'POST' })
      if (res.ok) {
        setWishlistIds((prev) => new Set([...prev, item.id]))
      } else {
        const j = await res.json()
        toast.error(j.error)
      }
    }
  }

  async function handleBuy(item: ShopItem) {
    if (!session) {
      router.push(LOGIN_HREF)
      return
    }
    setBuying(item.id)
    try {
      const res = await fetch('/api/shop/buy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: item.id }),
      })
      const j = await res.json()
      if (res.ok) {
        const cost = effectivePrice(item)
        toast.success(`Zakupiono: ${item.name}!`)
        setPreviewItem(null)
        setShopData((prev) => prev ? {
          ...prev,
          items: prev.items.map((i) => i.id === item.id
            ? { ...i, owned: true, quantity: i.quantity + (isConsumable(i) ? 1 : 0) }
            : i
          ),
        } : prev)
        setBalance((b) => item.currency === 'coins' ? { ...b, coins: b.coins - cost } : { ...b, gems: b.gems - cost })
        router.refresh()
      } else {
        toast.error(j.error)
      }
    } finally {
      setBuying(null)
    }
  }

  async function handleClaim(item: ShopItem) {
    setBuying(item.id)
    try {
      const res = await fetch(`/api/shop/daily-free/${item.id}`, { method: 'POST' })
      const j = await res.json()
      if (res.ok) {
        toast.success(`Odebrano: ${item.name}!`)
        setShopData((prev) => prev ? {
          ...prev,
          items: prev.items.map((i) => i.id === item.id ? { ...i, dailyFreeClaimed: true, owned: true } : i),
        } : prev)
      } else {
        toast.error(j.error)
      }
    } finally {
      setBuying(null)
    }
  }

  async function handleEquip(item: ShopItem) {
    setBuying(item.id)
    try {
      const res = await fetch('/api/shop/equip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: item.id }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success(`Założono: ${item.name}!`)
        setShopData((prev) => prev ? {
          ...prev,
          items: prev.items.map((i) => {
            if (i.category === item.category) return { ...i, isEquipped: i.id === item.id }
            return i
          }),
        } : prev)
        setPreviewItem((prev) => prev ? { ...prev, isEquipped: true } : null)
        router.refresh()
      } else {
        toast.error(j.error)
      }
    } finally {
      setBuying(null)
    }
  }

  const superFiltered = superCatItems(superCat, items)
  const subCategories = ['all', ...Array.from(new Set(superFiltered.map((i) => i.category)))]

  const applyFilters = (list: ShopItem[]) => {
    let out = list
    if (!showUnavailable) out = out.filter((i) => i.inRotation)
    if (search.trim()) {
      const q = search.toLowerCase()
      out = out.filter((i) => i.name.toLowerCase().includes(q) || i.description.toLowerCase().includes(q))
    }
    if (filterRarity !== 'all') out = out.filter((i) => i.rarity === filterRarity)
    if (filterCurrency !== 'all') out = out.filter((i) => i.currency === filterCurrency)
    const minP = parseInt(filterMinPrice)
    const maxP = parseInt(filterMaxPrice)
    if (!isNaN(minP) && minP > 0) out = out.filter((i) => effectivePrice(i) >= minP)
    if (!isNaN(maxP) && maxP > 0) out = out.filter((i) => effectivePrice(i) <= maxP)
    if (filterDiscount) out = out.filter((i) => i.onSale)
    if (filterLimited) out = out.filter((i) => i.isLimitedEdition)
    // Sort: unclaimed daily-free → available → locked → unavailable → claimed daily-free
    const sortWeight = (i: ShopItem) => {
      if (i.isDailyFree && !i.dailyFreeClaimed) return 0
      if (i.isDailyFree && i.dailyFreeClaimed) return 4
      if (i.inRotation && !i.isLocked) return 1
      if (i.inRotation && i.isLocked) return 2  // in rotation but requirements not met
      return 3                                    // not in rotation = niedostępne
    }
    return [...out].sort((a, b) => sortWeight(a) - sortWeight(b))
  }

  const filtered = applyFilters(category === 'all' ? superFiltered : superFiltered.filter((i) => i.category === category))
  const featured = superFiltered.find((i) => i.onSale && i.inRotation) ?? superFiltered.find((i) => i.inRotation)
  const filtersActive = !!(search || filterRarity !== 'all' || filterMinPrice || filterMaxPrice || filterCurrency !== 'all' || filterDiscount || filterLimited || showUnavailable)
  const ownedItemIds = new Set(items.filter((i) => i.owned).map((i) => i.id))

  function clearFilters() {
    setSearch('')
    setFilterRarity('all')
    setFilterMinPrice('')
    setFilterMaxPrice('')
    setFilterCurrency('all')
    setFilterDiscount(false)
    setFilterLimited(false)
    setShowUnavailable(false)
  }

  const SidebarFilters = (
    <div className="space-y-4">
      {/* Rarity — hard checkbox squares in the rarity colour */}
      <FilterSection title="Rzadkość" open={openRarity} onToggle={() => setOpenRarity((v) => !v)}>
        <div className="flex flex-col gap-[7px]">
          {[{ key: 'all', label: 'Wszystkie', colour: 'var(--gg-ink)' },
            ...RARITY_KEYS.map((k) => ({ key: k as string, label: GG_RARITY[k].label, colour: GG_RARITY[k].bg }))
          ].map(({ key, label, colour }) => {
            const on = filterRarity === key
            return (
              <button
                key={key}
                onClick={() => setFilterRarity(key)}
                aria-pressed={on}
                className="flex cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 text-left"
              >
                <span
                  aria-hidden
                  className="h-[15px] w-[15px] flex-none border-[3px] border-[var(--gg-edge)] shadow-[2px_2px_0_var(--gg-shadow)]"
                  style={{ background: on ? colour : 'transparent' }}
                />
                <span
                  className="font-ui text-[13px] font-bold"
                  style={{ color: on ? colour : 'var(--gg-meta)' }}
                >
                  {label}
                </span>
              </button>
            )
          })}
        </div>
      </FilterSection>

      {/* Currency */}
      <FilterSection title="Waluta" open={openWaluta} onToggle={() => setOpenWaluta((v) => !v)}>
        <div className="flex flex-wrap gap-2">
          {([
            { key: 'all', label: 'Obie', kind: null },
            { key: 'coins', label: 'Monety', kind: 'coins' as const },
            { key: 'gems', label: 'Gemy', kind: 'gems' as const },
          ]).map(({ key, label, kind }) => {
            const on = filterCurrency === key
            return (
              <button
                key={key}
                onClick={() => setFilterCurrency(key)}
                aria-pressed={on}
                className={`inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] transition-all ${
                  on
                    ? 'border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]'
                    : 'border-2 border-dashed border-[var(--gg-sketch)] text-[var(--gg-muted)] hover:text-[var(--gg-pink)]'
                }`}
              >
                {kind && <GGCurrencyIcon kind={kind} size={13} />}
                {label}
              </button>
            )
          })}
        </div>
      </FilterSection>

      {/* Price */}
      <FilterSection title="Cena" open={openCena} onToggle={() => setOpenCena((v) => !v)}>
        <div className="flex gap-2 items-center">
          <input
            type="number"
            min={0}
            placeholder="0"
            aria-label="Cena od"
            value={filterMinPrice}
            onChange={(e) => setFilterMinPrice(e.target.value)}
            className="w-full border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-2 py-1.5 text-center font-mono text-[11px] font-bold text-[var(--gg-ink)] outline-none transition-colors placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
          />
          <span className="shrink-0 font-mono text-[11px] text-[var(--gg-meta)]">—</span>
          <input
            type="number"
            min={0}
            placeholder="5000"
            aria-label="Cena do"
            value={filterMaxPrice}
            onChange={(e) => setFilterMaxPrice(e.target.value)}
            className="w-full border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-2 py-1.5 text-center font-mono text-[11px] font-bold text-[var(--gg-ink)] outline-none transition-colors placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
          />
        </div>
      </FilterSection>

      {/* Additional — the design's dotted toggle buttons */}
      <FilterSection title="Dodatkowe" open={openDodatkowe} onToggle={() => setOpenDodatkowe((v) => !v)}>
        <div className="flex flex-col gap-2">
          {[
            { label: 'Tylko przecenione', state: filterDiscount, set: setFilterDiscount },
            { label: 'Tylko limitowane', state: filterLimited, set: setFilterLimited },
            { label: 'Pokaż niedostępne', state: showUnavailable, set: setShowUnavailable },
          ].map(({ label, state, set }) => (
            <button
              key={label}
              type="button"
              role="switch"
              aria-checked={state}
              onClick={() => set(!state)}
              className={`inline-flex cursor-pointer items-center gap-2 px-2.5 py-[7px] text-left font-mono text-[9px] font-bold uppercase tracking-[1px] transition-all ${
                state
                  ? '-rotate-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]'
                  : 'border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-muted)]'
              }`}
            >
              <span
                aria-hidden
                className="h-2.5 w-2.5 flex-none border-2"
                style={{
                  borderColor: state ? '#141118' : 'var(--gg-sketch)',
                  background: state ? '#141118' : 'transparent',
                }}
              />
              {label}
            </button>
          ))}
        </div>
      </FilterSection>

      {filtersActive && (
        <button
          onClick={clearFilters}
          className="w-full cursor-pointer border-2 border-dashed border-[var(--gg-pink)] py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)] transition-colors hover:bg-[var(--gg-pink)] hover:text-white"
        >
          Wyczyść filtry ✕
        </button>
      )}
    </div>
  )

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-9 space-y-6">

      {/* Header */}
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <GGHeading level={1} className="text-[clamp(2.125rem,4.6vw,3.25rem)]" style={{ textShadow: '3px 3px 0 var(--gg-pink)' }}>
            Sklep
          </GGHeading>
          <p className="mt-1.5 font-ui text-sm text-[var(--gg-muted)]">Codzienna rotacja · kosmetyki, ramki, motywy i tytuły</p>
        </div>
        <span className="flex-1" />
        {!loading && (
          <span
            className="inline-flex items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3.5 py-1.5 font-mono text-xs font-bold uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)]"
            style={{ animation: 'ggtick 1.4s ease-in-out infinite' }}
            title="Nowe przedmioty pojawiają się codziennie o północy"
          >
            <GGIcon group="fun" name="hourglass" size={17} /> Rotacja za {countdown}
          </span>
        )}
        {guest ? (
          <GuestBuyCTA />
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-1.5 shadow-[2px_2px_0_var(--gg-shadow)]">
              <GGCurrencyIcon kind="coins" size={17} />
              <GGNum className="text-base text-[var(--gg-yellow)]">{balance.coins.toLocaleString()}</GGNum>
            </span>
            <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-1.5 shadow-[2px_2px_0_var(--gg-shadow)]">
              <GGCurrencyIcon kind="gems" size={15} />
              <GGNum className="text-base text-[var(--gg-cyan)]">{balance.gems}</GGNum>
            </span>
          </>
        )}
      </div>

      {/* Guest strip — the catalogue is open, the till is not */}
      {guest && (
        <div className="flex flex-wrap items-center gap-3 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-4 py-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggArt('pixelHeart')} alt="" aria-hidden draggable={false} className="w-9 shrink-0 select-none drop-shadow-[2px_3px_0_var(--gg-shadow)]" />
          <p className="min-w-[220px] flex-1 font-ui text-sm text-[var(--gg-muted)]">
            <span className="font-bold text-[var(--gg-ink)]">Przeglądasz sklep jako gość.</span>{' '}
            Rotacja, ceny i rzadkości są prawdziwe — zakup, założenie kosmetyku i lista życzeń wymagają konta.
          </p>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--gg-pink)]" />
        </div>
      ) : (
        <>
          {/* Featured item — grain wall, floating art, die-cut discount splotch */}
          {featured && (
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
                    {featured.isLimitedEdition && featured.limitedUntil && (
                      <CountdownBadge until={featured.limitedUntil} />
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Super-category tabs */}
          <div className="flex flex-wrap gap-2">
            {SUPER_CATS.map((sc) => (
              <button
                key={sc.key}
                onClick={() => { setSuperCat(sc.key); setCategory('all') }}
                className={ggTabClass(superCat === sc.key, 'lime')}
              >
                {sc.label}
              </button>
            ))}
          </div>

          {/* Sidebar + grid */}
          <div className="lg:grid lg:grid-cols-[250px_minmax(0,1fr)] gap-6 items-start">

            {/* ── Desktop sidebar ─────────────────────────── */}
            <div className="hidden lg:flex flex-col gap-5 sticky top-4">
              {/* Search */}
              <input
                type="text"
                placeholder="SZUKAJ PRZEDMIOTU…"
                aria-label="Szukaj przedmiotu"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-3.5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] outline-none transition-colors placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
              />

              <GGSurface tilt="l" className="overflow-hidden">
                <div className="gg-panel-head">
                  <span className="font-num text-[13px] tracking-[2px] text-white">FILTRY</span>
                  {filtersActive && (
                    <button
                      onClick={clearFilters}
                      className="cursor-pointer border-0 bg-transparent font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#C2B2D8] transition-colors hover:text-[var(--gg-pink)]"
                    >
                      Wyczyść ✕
                    </button>
                  )}
                </div>
                <div className="p-3.5">{SidebarFilters}</div>
              </GGSurface>

              {/* Podkategorie */}
              <div className="space-y-1.5">
                <GGMeta>Podkategorie</GGMeta>
                {subCategories.map((c) => {
                  const count = c === 'all'
                    ? superFiltered.filter((i) => showUnavailable || i.inRotation).length
                    : superFiltered.filter((i) => i.category === c && (showUnavailable || i.inRotation)).length
                  return (
                    <button
                      key={c}
                      onClick={() => setCategory(c)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left font-ui text-[13px] font-bold transition-all ${
                        category === c
                          ? '-rotate-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-purple)] text-white shadow-[2px_2px_0_var(--gg-shadow)]'
                          : 'border-2 border-dashed border-[var(--gg-sketch)] text-[var(--gg-muted)] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]'
                      }`}
                    >
                      {CATEGORY_LABELS[c] ?? c}
                      <GGNum className="text-sm">{count}</GGNum>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-4">
              {/* ── Mobile: search + filter toggle ────── */}
              <div className="lg:hidden space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="SZUKAJ…"
                    aria-label="Szukaj przedmiotu"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="min-w-0 flex-1 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] outline-none transition-colors placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
                  />
                  <button
                    onClick={() => setMobileFiltersOpen((v) => !v)}
                    aria-expanded={mobileFiltersOpen}
                    className={`flex shrink-0 cursor-pointer items-center gap-1.5 px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] transition-all ${
                      mobileFiltersOpen || filtersActive
                        ? '-rotate-1 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]'
                        : 'border-[3px] border-dashed border-[var(--gg-sketch)] text-[var(--gg-muted)]'
                    }`}
                  >
                    Filtry
                    <span aria-hidden className="font-mono text-[11px] leading-none">{mobileFiltersOpen ? '−' : '+'}</span>
                  </button>
                </div>
                <AnimatePresence>
                  {mobileFiltersOpen && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                      <div className="border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] p-4">
                        {SidebarFilters}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {subCategories.map((c) => (
                    <button key={c} onClick={() => setCategory(c)} className={`${ggTabClass(category === c, 'purple', 'sm')} min-h-[36px] flex-shrink-0`}>
                      {CATEGORY_LABELS[c] ?? c}
                    </button>
                  ))}
                </div>
              </div>

              {/* ── AD ─────────────────────────────────────────────────────────
                  Above a populated catalogue grid on a page guests can browse.
                  `hasContent` follows the *filtered* list, so a category with no
                  matches shows its empty state without a unit beside it.
                  See components/ads/AdBanner.tsx for the policy this satisfies. */}
              {filtered.length > 0 && (
                <AdBanner
                  slot={adSlot('shop')}
                  format="horizontal"
                  surface="content-listing"
                  hasContent={filtered.length > 0}
                  className="mb-4 w-full"
                />
              )}

              {/* Item grid — tilted die-cut cards */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-[18px]">
                {filtered.map((item, idx) => {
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
                      key={item.id}
                      onClick={() => openModal(item)}
                      className={`gg-surface gg-lift relative flex cursor-pointer flex-col overflow-hidden ${idx % 2 ? 'rotate-[0.4deg]' : '-rotate-[0.5deg]'} ${
                        unavailable ? 'opacity-70 grayscale' : ''
                      }`}
                    >
                      {flag && <GGCornerFlag tone={flag.tone}>{flag.text}</GGCornerFlag>}

                      {/* Wishlist heart */}
                      {guest && !unavailable && (
                        <span className="absolute right-2 top-2 z-[2]">
                          <GuestHeart className="w-[28px] select-none opacity-30 drop-shadow-[1px_2px_0_var(--gg-shadow)]" />
                        </span>
                      )}
                      {!guest && !item.owned && !unavailable && (
                        <button
                          onClick={(e) => toggleWishlist(e, item)}
                          title={wishlistIds.has(item.id) ? 'Usuń z listy życzeń' : 'Dodaj do listy życzeń'}
                          aria-pressed={wishlistIds.has(item.id)}
                          className="absolute right-2 top-2 z-[2] cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:-rotate-6 hover:scale-125"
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
                              disabled={item.isEquipped || !['avatar_frame', 'profile_theme', 'title'].includes(item.category)}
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
                })}
                {filtered.length === 0 && (
                  <div className="col-span-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)]">
                    <GGEmptyState
                      icon={<GGIcon group="object" name="shopping-cart" size={60} className="opacity-70" />}
                      title="półki czekają"
                      hint="Brak przedmiotów w tej kategorii"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Item preview modal */}
      <AnimatePresence>
        {previewItem && (
          <ItemPreviewModal
            item={previewItem}
            onClose={() => setPreviewItem(null)}
            onBuy={handleBuy}
            onClaim={handleClaim}
            onEquip={handleEquip}
            buying={buying}
            balance={balance}
            ownedItemIds={ownedItemIds}
            userStats={userStats}
            startConfirm={modalStartConfirm}
            guest={guest}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
