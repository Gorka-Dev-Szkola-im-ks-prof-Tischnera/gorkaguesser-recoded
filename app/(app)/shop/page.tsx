'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import Image from 'next/image'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ShoppingBag, Loader2, ShoppingCart, Star, X, Clock, Gift, Lock, Zap, Search,
  SlidersHorizontal, ChevronDown, Timer, CheckCircle, XCircle,
} from 'lucide-react'
import { ThemePreviewMini, ThemePreviewFull } from '@/components/ThemePreviewCard'
import { getFontFamily } from '@/lib/shopFonts'
import TitleBadge from '@/components/TitleBadge'
import { UserAvatar } from '@/components/UserAvatar'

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

const RARITY_CONFIG: Record<string, { label: string; color: string }> = {
  common:    { label: 'Zwykły',          color: 'text-slate-400 bg-slate-800' },
  uncommon:  { label: 'Niezwykły',       color: 'text-emerald-400 bg-emerald-900/40' },
  rare:      { label: 'Rzadki',          color: 'text-blue-400 bg-blue-900/40' },
  epic:      { label: 'Epicki',          color: 'text-violet-400 bg-violet-900/40' },
  legendary: { label: 'Legendarny',      color: 'text-amber-400 bg-amber-900/40' },
  limited:   { label: 'Limited Edition', color: 'text-rose-400 bg-rose-900/40' },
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
    <div className="flex items-center justify-center gap-1 bg-amber-950/80 text-amber-300 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md">
      <Timer className="h-2.5 w-2.5 shrink-0" /> {t}
    </div>
  )
}

function CurrencyIcon({ currency, size = 14 }: { currency: string; size?: number }) {
  return (
    <Image
      src={currency === 'coins' ? '/icons/Coins_money.png' : '/icons/Diamond_Gems.png'}
      alt={currency}
      width={size}
      height={size}
      className="object-contain"
      style={{ width: size, height: size }}
    />
  )
}

function FilterSection({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div>
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider py-1 mb-2 hover:text-slate-300 transition-colors"
      >
        {title}
        <ChevronDown className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} />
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

function ItemPreviewModal({ item, onClose, onBuy, onClaim, onEquip, buying, balance, ownedItemIds, userStats, startConfirm }: {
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
}) {
  const [confirming, setConfirming] = useState(startConfirm)

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  const price = effectivePrice(item)
  const canAfford = item.currency === 'coins' ? balance.coins >= price : balance.gems >= price
  const dependencyMissing = item.requiresItemId !== null && !ownedItemIds.has(item.requiresItemId)
  const unavailable = !item.inRotation
  const locked = item.isLocked && !item.owned
  const balanceAfter = (item.currency === 'coins' ? balance.coins : balance.gems) - price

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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.92, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.92, opacity: 0, y: 20 }}
        transition={{ type: 'spring', duration: 0.4 }}
        className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Image / icon area */}
        <div className={`relative overflow-hidden ${(item.category === 'profile_theme' || item.category === 'font' || item.category === 'title' || item.category === 'avatar_frame') && !item.imageUrl ? '' : 'bg-gradient-to-br from-slate-800 to-slate-900 p-8 flex items-center justify-center min-h-[200px]'}`}>
          <button onClick={onClose} className="absolute top-3 right-3 z-10 p-2 rounded-full text-slate-400 hover:text-white hover:bg-slate-700/80 transition-colors">
            <X className="h-4 w-4" />
          </button>
          {unavailable && (
            <div className="absolute top-3 left-3 z-10 bg-slate-700 text-slate-300 text-xs font-bold px-2 py-1 rounded-lg">
              Niedostępne
            </div>
          )}
          {!unavailable && item.onSale && item.salePercent > 0 && (
            <div className="absolute top-3 left-3 z-10 bg-rose-600 text-white text-xs font-bold px-2 py-1 rounded-lg">
              -{item.salePercent}% WYPRZEDAŻ
            </div>
          )}
          {item.isLimitedEdition && !unavailable && (
            <div className="absolute top-3 left-3 z-10 bg-amber-600 text-white text-xs font-bold px-2 py-1 rounded-lg flex items-center gap-1">
              <Timer className="h-3 w-3" /> Limitowane
            </div>
          )}
          {item.category === 'avatar_frame' && !item.imageUrl ? (
            <div className="w-full min-h-[200px] flex flex-col items-center justify-center gap-4 bg-gradient-to-b from-slate-900 to-slate-800">
              <UserAvatar username="A" size={80} frameEffect={item.frameEffect} />
              <span className="text-slate-500 text-xs tracking-wide">Wygląd po założeniu</span>
            </div>
          ) : item.category === 'title' ? (
            <div className="w-full min-h-[200px] flex flex-col items-center justify-center gap-4 bg-gradient-to-b from-slate-900 to-slate-800">
              <TitleBadge name={item.name} icon={item.icon} effect={item.titleEffect} size="md" />
              <span className="text-slate-500 text-xs tracking-wide">Wygląd po założeniu</span>
            </div>
          ) : item.category === 'font' && !item.imageUrl ? (
            <div className="w-full min-h-[200px] flex flex-col items-center justify-center gap-3 bg-slate-900">
              <span style={{ fontFamily: getFontFamily(item.name), fontSize: 72, lineHeight: 1, color: '#e2e8f0' }}>Aa</span>
              <span style={{ fontFamily: getFontFamily(item.name), fontSize: 18, color: '#94a3b8' }}>Gorka Guesser</span>
            </div>
          ) : item.category === 'profile_theme' && !item.imageUrl ? (
            <ThemePreviewFull name={item.name} />
          ) : item.imageUrl ? (
            <Image src={item.imageUrl} alt={item.name} width={160} height={160} className="object-contain max-h-40" unoptimized />
          ) : (
            <span className="text-7xl">{item.icon}</span>
          )}
        </div>

        {/* Content — info view / confirm view */}
        <AnimatePresence mode="wait" initial={false}>
          {!confirming ? (
            <motion.div key="info" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.15 }} className="p-6 space-y-4">
              {/* Header */}
              <div>
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{CATEGORY_LABELS[item.category] ?? item.category}</span>
                  {item.rarity !== 'common' && (
                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded-md ${RARITY_CONFIG[item.rarity]?.color ?? ''}`}>{RARITY_CONFIG[item.rarity]?.label ?? item.rarity}</span>
                  )}
                  {item.isDailyFree && <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded-md flex items-center gap-1"><Gift className="h-3 w-3" /> Darmowy dziś</span>}
                  {isConsumable(item) && item.owned && <span className="text-xs font-bold text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded-md flex items-center gap-1"><Zap className="h-3 w-3" /> x{item.quantity}</span>}
                </div>
                <h2 className="font-display text-xl uppercase tracking-[1px] text-white">{item.name}</h2>
                <p className="text-slate-400 text-sm mt-2 leading-relaxed">{item.description}</p>
                {item.isLimitedEdition && item.limitedUntil && !unavailable && (
                  <div className="mt-2 flex items-center gap-2 bg-amber-950/40 border border-amber-500/20 rounded-lg px-3 py-2">
                    <Timer className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span className="text-xs text-amber-300">Oferta wygasa za: <CountdownBadge until={item.limitedUntil} /></span>
                  </div>
                )}
              </div>

              {/* Alerts */}
              {dependencyMissing && (
                <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2.5 text-amber-400 text-sm">
                  <Lock className="h-4 w-4 shrink-0" /><span>Wymaga wcześniejszego zakupu zależnego przedmiotu</span>
                </div>
              )}
              {unavailable && (
                <div className="flex items-center gap-2 bg-slate-800 border-2 border-[var(--gg-edge)] rounded-xl px-3 py-2.5 text-slate-400 text-sm">
                  <Clock className="h-4 w-4 shrink-0" /><span>Niedostępne — wróci w przyszłej rotacji</span>
                </div>
              )}

              {/* Requirements */}
              {requirements.length > 0 && (
                <div className="bg-slate-800/60 border-2 border-[var(--gg-edge)] rounded-xl p-3 space-y-2">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Wymagania</p>
                  {requirements.map((req) => (
                    <div key={req.label} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {req.met
                          ? <CheckCircle className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          : <XCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />}
                        <span className={`text-sm ${req.met ? 'text-slate-200' : 'text-slate-400'}`}>{req.label}</span>
                      </div>
                      <span className="text-xs text-slate-500 shrink-0">{req.current}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Last seen */}
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <Clock className="h-3 w-3 shrink-0" />
                <span>{item.lastRotatedAt ? `W rotacji: ${relativeTime(item.lastRotatedAt)}` : 'Jeszcze nie było w sklepie'}</span>
                {item.lastSaleAt && <><span className="text-slate-800">·</span><span>Wyprzedaż: {relativeTime(item.lastSaleAt)}</span></>}
              </div>

              {/* Price */}
              {!item.isDailyFree && !unavailable && !locked && (
                <div className="flex items-center gap-3">
                  {item.onSale && item.originalPrice && (
                    <div className="flex items-center gap-1 text-slate-500 text-sm line-through"><span>{item.originalPrice}</span><CurrencyIcon currency={item.currency} size={13} /></div>
                  )}
                  <div className={`flex items-center gap-1.5 font-bold text-xl ${item.currency === 'coins' ? 'text-amber-400' : 'text-cyan-400'}`}>
                    <span>{price}</span><CurrencyIcon currency={item.currency} size={18} />
                  </div>
                </div>
              )}

              {/* Action button */}
              <div className="pt-1">
                {unavailable ? (
                  <button disabled className="w-full flex items-center justify-center gap-2 bg-slate-800 text-slate-500 cursor-not-allowed font-semibold py-3 rounded-xl">Niedostępne</button>
                ) : locked ? (
                  <button disabled className="w-full flex items-center justify-center gap-2 bg-slate-800 text-slate-500 cursor-not-allowed font-semibold py-3 rounded-xl">
                    <Lock className="h-4 w-4" /> Zablokowane
                  </button>
                ) : item.isDailyFree ? (
                  <button disabled={item.dailyFreeClaimed || buying === item.id} onClick={() => onClaim(item)} className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-all">
                    {buying === item.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}
                    {item.dailyFreeClaimed ? 'Już odebrano dziś' : 'Odbierz za darmo'}
                  </button>
                ) : item.owned && !isConsumable(item) ? (
                  <button disabled={item.isEquipped || !['avatar_frame', 'profile_theme', 'title', 'font'].includes(item.category)} onClick={() => onEquip(item)} className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-all">
                    {item.isEquipped ? '✓ Założone' : 'Załóż'}
                  </button>
                ) : (
                  <button disabled={buying === item.id || !canAfford || dependencyMissing} onClick={() => setConfirming(true)} className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-all">
                    <ShoppingCart className="h-4 w-4" />
                    {!canAfford ? 'Za mało środków' : isConsumable(item) && item.owned ? `Kup jeszcze (x${item.quantity})` : 'Kup teraz'}
                  </button>
                )}
              </div>
            </motion.div>
          ) : (
            <motion.div key="confirm" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.15 }} className="p-6 space-y-5">
              <div className="text-center space-y-0.5">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Potwierdź zakup</p>
                <h2 className="text-lg font-bold text-white">{item.name}</h2>
              </div>

              <div className="bg-slate-800/60 border-2 border-[var(--gg-edge)] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-400">Cena</span>
                  <div className={`flex items-center gap-1.5 font-bold text-lg ${item.currency === 'coins' ? 'text-amber-400' : 'text-cyan-400'}`}>
                    {item.onSale && item.originalPrice && <span className="text-slate-500 text-sm line-through font-normal mr-1">{item.originalPrice}</span>}
                    <span>{price}</span><CurrencyIcon currency={item.currency} size={16} />
                  </div>
                </div>
                {canAfford && (
                  <div className="flex items-center justify-between border-t border-slate-700/40 pt-3">
                    <span className="text-sm text-slate-400">Saldo po zakupie</span>
                    <div className={`flex items-center gap-1.5 font-semibold ${item.currency === 'coins' ? 'text-amber-400' : 'text-cyan-400'}`}>
                      <span>{Math.max(0, balanceAfter).toLocaleString()}</span><CurrencyIcon currency={item.currency} size={14} />
                    </div>
                  </div>
                )}
                {!canAfford && <p className="text-xs text-red-400 text-center">Za mało {item.currency === 'coins' ? 'monet' : 'gemów'}</p>}
              </div>

              <div className="flex gap-3">
                <button onClick={() => setConfirming(false)} className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold transition-all text-sm">
                  Anuluj
                </button>
                <button disabled={buying === item.id || !canAfford} onClick={() => onBuy(item)} className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold transition-all text-sm">
                  {buying === item.id && <Loader2 className="h-4 w-4 animate-spin" />}
                  Tak, kup
                </button>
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
  const { data: session } = useSession()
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

  const loadData = useCallback(() => {
    Promise.all([
      fetch('/api/shop').then((r) => r.json()),
      fetch('/api/profile').then((r) => r.json()),
      fetch('/api/wishlist').then((r) => r.json()),
    ]).then(([sd, profileData, wishlistData]) => {
      setShopData(sd)
      if (sd?.userStats) setUserStats(sd.userStats)
      setBalance({ coins: profileData.coins ?? 0, gems: profileData.gems ?? 0 })
      if (Array.isArray(wishlistData)) {
        setWishlistIds(new Set(wishlistData.map((i: { id: number }) => i.id)))
      }
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  useEffect(() => { loadData() }, [loadData])

  // Auto-refresh when the daily rotation resets
  useEffect(() => {
    if (!shopData?.resetAt) return
    const ms = new Date(shopData.resetAt).getTime() - Date.now()
    if (ms <= 0) return
    const id = setTimeout(() => loadData(), ms + 1000)
    return () => clearTimeout(id)
  }, [shopData?.resetAt, loadData])

  const items = shopData?.items ?? []

  async function toggleWishlist(e: React.MouseEvent, item: ShopItem) {
    e.stopPropagation()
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
      router.push('/login?callbackUrl=/shop')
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
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Filtry</p>

      {/* Rarity */}
      <FilterSection title="Rzadkość" open={openRarity} onToggle={() => setOpenRarity((v) => !v)}>
        <div className="space-y-1">
          {[{ key: 'all', label: 'Wszystkie' }, ...Object.entries(RARITY_CONFIG).map(([k, v]) => ({ key: k, label: v.label }))].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setFilterRarity(key)}
              className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 ${filterRarity === key ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}`}
            >
              {key !== 'all' && <span className={`w-2 h-2 rounded-full shrink-0 ${RARITY_CONFIG[key]?.color.split(' ')[0].replace('text-', 'bg-')}`} />}
              {label}
            </button>
          ))}
        </div>
      </FilterSection>

      {/* Currency */}
      <FilterSection title="Waluta" open={openWaluta} onToggle={() => setOpenWaluta((v) => !v)}>
        <div className="flex gap-1.5">
          {[
            { key: 'all', label: 'Obie', img: null },
            { key: 'coins', label: 'Monety', img: '/icons/Coins_money.png' },
            { key: 'gems', label: 'Gemy', img: '/icons/Diamond_Gems.png' },
          ].map(({ key, label, img }) => (
            <button
              key={key}
              onClick={() => setFilterCurrency(key)}
              className={`flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-all ${filterCurrency === key ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
            >
              {img && <Image src={img} alt={label} width={13} height={13} className="object-contain shrink-0" />}
              <span className="truncate">{key === 'all' ? 'Obie' : img ? '' : label}</span>
              {img && <span className="sr-only">{label}</span>}
            </button>
          ))}
        </div>
      </FilterSection>

      {/* Price */}
      <FilterSection title="Cena" open={openCena} onToggle={() => setOpenCena((v) => !v)}>
        <div className="flex gap-2 items-center">
          <input
            type="number"
            min={0}
            placeholder="Min"
            value={filterMinPrice}
            onChange={(e) => setFilterMinPrice(e.target.value)}
            className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
          />
          <span className="text-slate-600 text-xs shrink-0">—</span>
          <input
            type="number"
            min={0}
            placeholder="Max"
            value={filterMaxPrice}
            onChange={(e) => setFilterMaxPrice(e.target.value)}
            className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
          />
        </div>
      </FilterSection>

      {/* Additional */}
      <FilterSection title="Dodatkowe" open={openDodatkowe} onToggle={() => setOpenDodatkowe((v) => !v)}>
        <div className="space-y-2">
          {[
            { label: 'Tylko przecenione', state: filterDiscount, set: setFilterDiscount },
            { label: 'Tylko limitowane', state: filterLimited, set: setFilterLimited },
            { label: 'Pokaż niedostępne', state: showUnavailable, set: setShowUnavailable },
          ].map(({ label, state, set }) => (
            <label key={label} className="flex items-center gap-2 cursor-pointer group">
              <input
                type="checkbox"
                checked={state}
                onChange={(e) => set(e.target.checked)}
                className="accent-indigo-500 w-3.5 h-3.5"
              />
              <span className="text-xs text-slate-400 group-hover:text-slate-200 transition-colors">{label}</span>
            </label>
          ))}
        </div>
      </FilterSection>

      {filtersActive && (
        <button
          onClick={clearFilters}
          className="w-full text-xs text-rose-400 hover:text-rose-300 py-1.5 border border-rose-500/30 rounded-lg transition-colors"
        >
          Wyczyść filtry ✕
        </button>
      )}
    </div>
  )

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center">
            <ShoppingBag className="h-5 w-5 text-indigo-400" />
          </div>
          <h1 className="font-display text-2xl uppercase tracking-[1px]">Sklep</h1>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-800 rounded-xl px-3 py-2">
            <Image src="/icons/Coins_money.png" alt="coins" width={18} height={18} className="w-4 h-4 object-contain" />
            <span className="font-bold text-amber-400 tabular-nums">{balance.coins.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-1.5 bg-slate-800 rounded-xl px-3 py-2">
            <Image src="/icons/Diamond_Gems.png" alt="gems" width={18} height={18} className="w-4 h-4 object-contain" />
            <span className="font-bold text-cyan-400 tabular-nums">{balance.gems}</span>
          </div>
        </div>
      </div>

      {/* Timer bar */}
      {!loading && (
        <div className="flex items-center gap-3 bg-slate-900 border-2 border-[var(--gg-edge)] rounded-xl px-4 py-3">
          <Clock className="h-4 w-4 text-indigo-400 shrink-0" />
          <span className="text-sm text-slate-400">Sklep resetuje się za</span>
          <span className="text-sm font-mono font-bold text-indigo-300">{countdown}</span>
          <span className="text-slate-600 text-xs ml-auto hidden sm:block">Nowe przedmioty pojawiają się codziennie o północy</span>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
        </div>
      ) : (
        <>
          {/* Featured item */}
          {featured && (
            <div
              className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-indigo-900/80 to-violet-900/80 border border-indigo-500/20 p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4 cursor-pointer hover:border-indigo-500/40 transition-all"
              onClick={() => setPreviewItem(featured)}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-indigo-600/5 to-violet-600/5" />
              {featured.onSale && (
                <div className="absolute top-0 right-0 bg-rose-600 text-white text-xs font-bold px-3 py-1.5 rounded-bl-xl">
                  -{featured.salePercent}% PROMOCJA
                </div>
              )}
              {featured.isLimitedEdition && (
                <div className="absolute top-0 left-0 bg-amber-600 text-white text-xs font-bold px-3 py-1.5 rounded-br-xl flex items-center gap-1">
                  <Timer className="h-3 w-3" /> Limitowane
                </div>
              )}
              {featured.imageUrl ? (
                <Image src={featured.imageUrl} alt={featured.name} width={72} height={72} className="relative z-10 object-contain shrink-0" unoptimized />
              ) : (
                <span className="relative z-10 text-6xl shrink-0">{featured.icon}</span>
              )}
              <div className="relative z-10 flex-1 min-w-0">
                <p className="text-xs font-semibold text-indigo-300 uppercase tracking-wider mb-1">
                  {featured.isLimitedEdition ? 'Oferta limitowana' : featured.onSale ? 'Polecany — w promocji' : 'Polecany'}
                </p>
                <h2 className="font-display text-xl uppercase tracking-[1px] text-white truncate">{featured.name}</h2>
                <p className="text-slate-300 text-sm mb-3 line-clamp-1">{featured.description}</p>
                <div className="flex items-center gap-3 flex-wrap">
                  <div>
                    {featured.onSale && featured.originalPrice && (
                      <div className="flex items-center gap-1 text-slate-500 text-xs line-through">
                        <span>{featured.originalPrice}</span>
                        <CurrencyIcon currency={featured.currency} size={11} />
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 font-bold text-lg text-white">
                      <span>{effectivePrice(featured)}</span>
                      <CurrencyIcon currency={featured.currency} size={18} />
                    </div>
                  </div>
                  <button
                    disabled={featured.owned || buying === featured.id}
                    onClick={(e) => { e.stopPropagation(); openModal(featured, !featured.owned) }}
                    className="flex items-center justify-center gap-2 bg-white text-slate-900 font-semibold px-4 py-2.5 rounded-xl hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm w-full sm:w-auto"
                  >
                    {buying === featured.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
                    {featured.owned ? 'Posiadasz' : 'Kup teraz'}
                  </button>
                  {featured.isLimitedEdition && featured.limitedUntil && (
                    <CountdownBadge until={featured.limitedUntil} />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Super-category tabs */}
          <div className="flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-b border-slate-800">
            {SUPER_CATS.map((sc) => (
              <button
                key={sc.key}
                onClick={() => { setSuperCat(sc.key); setCategory('all') }}
                className={`flex-shrink-0 px-4 py-2.5 text-sm font-semibold transition-all border-b-2 -mb-px ${
                  superCat === sc.key
                    ? 'border-indigo-500 text-indigo-300'
                    : 'border-transparent text-slate-500 hover:text-slate-300'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>

          {/* Sidebar + grid */}
          <div className="lg:grid lg:grid-cols-[220px_1fr] gap-6 items-start">

            {/* ── Desktop sidebar ─────────────────────────── */}
            <div className="hidden lg:flex flex-col gap-5 sticky top-4">
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Szukaj przedmiotu..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-xl pl-8 pr-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              {SidebarFilters}

              {/* Podkategorie */}
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Podkategorie</p>
                {subCategories.map((c) => {
                  const count = c === 'all'
                    ? superFiltered.filter((i) => showUnavailable || i.inRotation).length
                    : superFiltered.filter((i) => i.category === c && (showUnavailable || i.inRotation)).length
                  return (
                    <button
                      key={c}
                      onClick={() => setCategory(c)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium text-left transition-all ${
                        category === c ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {CATEGORY_LABELS[c] ?? c}
                      <span className={`text-xs px-1.5 py-0.5 rounded-md font-semibold ${category === c ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-400'}`}>
                        {count}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-4">
              {/* ── Mobile: search + filter toggle ────── */}
              <div className="lg:hidden space-y-2">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Szukaj..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-xl pl-8 pr-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                  <button
                    onClick={() => setMobileFiltersOpen((v) => !v)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-medium transition-all ${
                      mobileFiltersOpen || filtersActive
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    <ChevronDown className={`h-3 w-3 transition-transform ${mobileFiltersOpen ? 'rotate-180' : ''}`} />
                    {filtersActive && <span className="w-1.5 h-1.5 rounded-full bg-indigo-300" />}
                  </button>
                </div>
                <AnimatePresence>
                  {mobileFiltersOpen && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                      <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-xl p-4 space-y-4">
                        {SidebarFilters}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sticky top-0 z-10 bg-slate-950/90 backdrop-blur-sm -mx-4 px-4 pt-1">
                  {subCategories.map((c) => (
                    <button key={c} onClick={() => setCategory(c)} className={`flex-shrink-0 px-3 py-2 min-h-[36px] rounded-full text-xs font-medium transition-all ${category === c ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>
                      {CATEGORY_LABELS[c] ?? c}
                    </button>
                  ))}
                </div>
              </div>

              {/* Item grid */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                {filtered.map((item) => {
                  const price = effectivePrice(item)
                  const canAfford = item.currency === 'coins' ? balance.coins >= price : balance.gems >= price
                  const unavailable = !item.inRotation
                  const locked = item.isLocked && !item.owned

                  // Build requirement tooltip text
                  const lockReqs: string[] = []
                  if (item.requiredLevel > 0) lockReqs.push(`Poziom ${item.requiredLevel}`)
                  if (item.requiredGamesPlayed > 0) lockReqs.push(`${item.requiredGamesPlayed} gier`)
                  if (item.requiredTotalScore > 0) lockReqs.push(`${item.requiredTotalScore.toLocaleString()} pkt`)
                  if (item.requiredDailyStreak > 0) lockReqs.push(`Seria ${item.requiredDailyStreak} dni`)

                  return (
                    <div
                      key={item.id}
                      onClick={() => openModal(item)}
                      className={`relative bg-slate-900 rounded-xl p-4 flex flex-col gap-3 transition-all duration-200 border cursor-pointer ${
                        item.isDailyFree && !unavailable
                          ? 'ring-2 ring-emerald-500 border-emerald-500/30'
                          : 'border-slate-800'
                      } ${
                        unavailable
                          ? 'opacity-40 grayscale'
                          : 'hover:bg-slate-800 hover:shadow-lg hover:shadow-black/20 hover:-translate-y-0.5'
                      }`}
                    >
                      {/* Badges row */}
                      {unavailable && (
                        <div className="absolute top-2 right-2 bg-slate-700 text-slate-400 text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                          Niedostępne
                        </div>
                      )}
                      {locked && !unavailable && (
                        <div className="absolute top-2 right-2 bg-slate-800/90 text-slate-400 p-1 rounded-md">
                          <Lock className="h-3 w-3" />
                        </div>
                      )}
                      {!unavailable && item.isDailyFree && (
                        <div className="absolute top-2 left-2 bg-emerald-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
                          <Gift className="h-2.5 w-2.5" /> Gratis
                        </div>
                      )}
                      {!unavailable && item.isLimitedEdition && (
                        <div className="absolute top-2 left-2 bg-amber-600/90 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
                          <Timer className="h-2.5 w-2.5" /> Limit.
                        </div>
                      )}
                      {!unavailable && item.onSale && !item.owned && !item.isDailyFree && (
                        <div className="absolute top-2 right-2 bg-rose-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                          -{item.salePercent}%
                        </div>
                      )}
                      {!unavailable && item.owned && !isConsumable(item) && (
                        <div className="absolute top-2 right-2 bg-emerald-600/90 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                          {item.isEquipped ? '★ Założone' : '✓ Posiadasz'}
                        </div>
                      )}
                      {!unavailable && isConsumable(item) && item.owned && (
                        <div className="absolute top-2 right-2 bg-indigo-600/90 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                          x{item.quantity}
                        </div>
                      )}

                      {/* Icon */}
                      <div className="w-16 h-16 rounded-xl overflow-hidden mt-2">
                        {item.category === 'avatar_frame' && !item.imageUrl ? (
                          <div className="w-full h-full bg-slate-800/60 rounded-xl flex items-center justify-center">
                            <UserAvatar username="A" size={44} frameEffect={item.frameEffect} />
                          </div>
                        ) : item.category === 'title' ? (
                          <div className="w-full h-full bg-slate-800/60 rounded-xl flex items-center justify-center px-1">
                            <TitleBadge name={item.name} icon={item.icon} effect={item.titleEffect} size="sm" />
                          </div>
                        ) : item.category === 'font' && !item.imageUrl ? (
                          <div className="w-full h-full bg-slate-800/60 rounded-xl flex items-center justify-center">
                            <span style={{ fontFamily: getFontFamily(item.name), fontSize: 28, color: '#e2e8f0', fontWeight: 700 }}>Aa</span>
                          </div>
                        ) : item.category === 'profile_theme' && !item.imageUrl ? (
                          <ThemePreviewMini name={item.name} />
                        ) : item.imageUrl ? (
                          <div className="w-full h-full bg-slate-800/60 flex items-center justify-center">
                            <Image src={item.imageUrl} alt={item.name} width={56} height={56} className="object-contain" unoptimized />
                          </div>
                        ) : (
                          <div className="w-full h-full bg-slate-800/60 flex items-center justify-center">
                            <span className="text-3xl">{item.icon}</span>
                          </div>
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                          <p className="font-semibold text-slate-100 text-sm leading-tight">{item.name}</p>
                          {item.rarity !== 'common' && (
                            <span className={`text-[10px] font-bold px-1 py-0.5 rounded ${RARITY_CONFIG[item.rarity]?.color ?? ''}`}>
                              {RARITY_CONFIG[item.rarity]?.label}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-500 text-xs line-clamp-2">{item.description}</p>
                      </div>

                      {/* Limited countdown */}
                      {item.isLimitedEdition && item.limitedUntil && !unavailable && (
                        <CountdownBadge until={item.limitedUntil} />
                      )}

                      {/* Price + actions */}
                      <div className="flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
                        {item.isDailyFree ? (
                          <span className="text-emerald-400 text-xs font-bold flex items-center gap-1">
                            <Gift className="h-3 w-3" /> Gratis
                          </span>
                        ) : (
                          <div>
                            {item.onSale && item.originalPrice && (
                              <div className="flex items-center gap-0.5 text-slate-600 text-[10px] line-through">
                                <span>{item.originalPrice}</span>
                                <CurrencyIcon currency={item.currency} size={10} />
                              </div>
                            )}
                            <div className={`flex items-center gap-1 font-bold text-sm ${item.currency === 'coins' ? 'text-amber-400' : 'text-cyan-400'}`}>
                              <span>{price}</span>
                              <CurrencyIcon currency={item.currency} size={13} />
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-1.5">
                          {!item.owned && !unavailable && (
                            <button
                              onClick={(e) => toggleWishlist(e, item)}
                              title={wishlistIds.has(item.id) ? 'Usuń z listy życzeń' : 'Dodaj do listy życzeń'}
                              className={`p-2 min-w-[36px] min-h-[44px] flex items-center justify-center rounded-lg border transition-all ${
                                wishlistIds.has(item.id)
                                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                                  : 'bg-slate-800 border-slate-700 text-slate-500 hover:text-amber-400 hover:border-amber-500/40'
                              }`}
                            >
                              <Star className={`h-3.5 w-3.5 ${wishlistIds.has(item.id) ? 'fill-amber-400' : ''}`} />
                            </button>
                          )}
                          {unavailable ? (
                            <button disabled className="flex items-center justify-center gap-1 bg-slate-800 text-slate-500 cursor-not-allowed text-xs font-semibold px-3 py-2 min-h-[44px] rounded-lg">
                              Niedostępne
                            </button>
                          ) : locked ? (
                            <button disabled className="flex items-center justify-center gap-1 bg-amber-900/60 text-amber-500 cursor-not-allowed text-xs font-semibold px-3 py-2 min-h-[44px] rounded-lg">
                              <Lock className="h-3 w-3" /> Zablokowane
                            </button>
                          ) : item.isDailyFree ? (
                            <button
                              disabled={item.dailyFreeClaimed || buying === item.id}
                              onClick={() => handleClaim(item)}
                              className="flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold px-3 py-2 min-h-[44px] rounded-lg transition-all"
                            >
                              {buying === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : item.dailyFreeClaimed ? 'Odebrano' : 'Odbierz'}
                            </button>
                          ) : item.owned && !isConsumable(item) ? (
                            <button
                              disabled={item.isEquipped || !['avatar_frame', 'profile_theme', 'title'].includes(item.category)}
                              onClick={() => handleEquip(item)}
                              className="flex items-center justify-center gap-1 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold px-3 py-2 min-h-[44px] rounded-lg transition-all"
                            >
                              {item.isEquipped ? 'Założone' : 'Załóż'}
                            </button>
                          ) : (
                            <button
                              disabled={buying === item.id || !canAfford}
                              onClick={(e) => { e.stopPropagation(); openModal(item, true) }}
                              className="flex items-center justify-center gap-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold px-3 py-2 min-h-[44px] rounded-lg transition-all"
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
                  <div className="col-span-full text-center py-12 text-slate-500 text-sm">
                    Brak przedmiotów w tej kategorii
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
          />
        )}
      </AnimatePresence>
    </div>
  )
}
