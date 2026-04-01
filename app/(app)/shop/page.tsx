'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import Image from 'next/image'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ShoppingBag, Loader2, ShoppingCart, Star, X, Clock, Gift, Lock, Zap, Search,
  SlidersHorizontal, ChevronDown, Timer,
} from 'lucide-react'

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

interface ShopData { items: ShopItem[]; resetAt: string }
interface Balance { coins: number; gems: number }

const CATEGORY_LABELS: Record<string, string> = {
  all:           'Wszystko',
  avatar_frame:  'Ramki avatara',
  profile_theme: 'Motywy profilu',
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
  { key: 'profil',     label: 'Profil',     match: ['avatar_frame', 'profile_theme'] },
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

function ItemPreviewModal({ item, onClose, onBuy, onClaim, onEquip, buying, balance, ownedItemIds }: {
  item: ShopItem
  onClose: () => void
  onBuy: (item: ShopItem) => void
  onClaim: (item: ShopItem) => void
  onEquip: (item: ShopItem) => void
  buying: number | null
  balance: Balance
  ownedItemIds: Set<number>
}) {
  const price = effectivePrice(item)
  const canAfford = item.currency === 'coins' ? balance.coins >= price : balance.gems >= price
  const dependencyMissing = item.requiresItemId !== null && !ownedItemIds.has(item.requiresItemId)
  const unavailable = !item.inRotation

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
        className="bg-slate-900 border border-slate-700/50 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Image / icon area */}
        <div className="relative bg-gradient-to-br from-slate-800 to-slate-900 p-8 flex items-center justify-center min-h-[200px]">
          <button onClick={onClose} className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-slate-700 transition-colors">
            <X className="h-4 w-4" />
          </button>
          {unavailable && (
            <div className="absolute top-3 left-3 bg-slate-700 text-slate-300 text-xs font-bold px-2 py-1 rounded-lg">
              Niedostępne
            </div>
          )}
          {!unavailable && item.onSale && item.salePercent > 0 && (
            <div className="absolute top-3 left-3 bg-rose-600 text-white text-xs font-bold px-2 py-1 rounded-lg">
              -{item.salePercent}% WYPRZEDAŻ
            </div>
          )}
          {item.isLimitedEdition && !unavailable && (
            <div className="absolute top-3 left-3 bg-amber-600 text-white text-xs font-bold px-2 py-1 rounded-lg flex items-center gap-1">
              <Timer className="h-3 w-3" /> Limitowane
            </div>
          )}
          {item.imageUrl ? (
            <Image src={item.imageUrl} alt={item.name} width={160} height={160} className="object-contain max-h-40" unoptimized />
          ) : (
            <span className="text-7xl">{item.icon}</span>
          )}
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                {CATEGORY_LABELS[item.category] ?? item.category}
              </span>
              {item.rarity !== 'common' && (
                <span className={`text-xs font-bold px-1.5 py-0.5 rounded-md ${RARITY_CONFIG[item.rarity]?.color ?? ''}`}>
                  {RARITY_CONFIG[item.rarity]?.label ?? item.rarity}
                </span>
              )}
              {item.isDailyFree && (
                <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                  <Gift className="h-3 w-3" /> Darmowy dziś
                </span>
              )}
              {isConsumable(item) && item.owned && (
                <span className="text-xs font-bold text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                  <Zap className="h-3 w-3" /> x{item.quantity}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-white">{item.name}</h2>
            <p className="text-slate-400 text-sm mt-2 leading-relaxed">{item.description}</p>
            {item.isLimitedEdition && item.limitedUntil && !unavailable && (
              <div className="mt-2 flex items-center gap-2 bg-amber-950/40 border border-amber-500/20 rounded-lg px-3 py-2">
                <Timer className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span className="text-xs text-amber-300">Oferta wygasa za: <CountdownBadge until={item.limitedUntil} /></span>
              </div>
            )}
          </div>

          {dependencyMissing && (
            <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2.5 text-amber-400 text-sm">
              <Lock className="h-4 w-4 shrink-0" />
              <span>Wymaga wcześniejszego zakupu zależnego przedmiotu</span>
            </div>
          )}

          {unavailable && (
            <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-slate-400 text-sm">
              <Clock className="h-4 w-4 shrink-0" />
              <span>Niedostępne — wróci w przyszłej rotacji</span>
            </div>
          )}

          {/* Price */}
          {!item.isDailyFree && !unavailable && (
            <div className="flex items-center gap-3">
              {item.onSale && item.originalPrice && (
                <div className="flex items-center gap-1 text-slate-500 text-sm line-through">
                  <span>{item.originalPrice}</span>
                  <CurrencyIcon currency={item.currency} size={13} />
                </div>
              )}
              <div className={`flex items-center gap-1.5 font-bold text-xl ${item.currency === 'coins' ? 'text-amber-400' : 'text-cyan-400'}`}>
                <span>{price}</span>
                <CurrencyIcon currency={item.currency} size={18} />
              </div>
            </div>
          )}

          {/* Action button */}
          <div className="pt-1">
            {unavailable ? (
              <button disabled className="w-full flex items-center justify-center gap-2 bg-slate-800 text-slate-500 cursor-not-allowed font-semibold py-3 rounded-xl">
                Niedostępne
              </button>
            ) : item.isDailyFree ? (
              <button
                disabled={item.dailyFreeClaimed || buying === item.id}
                onClick={() => onClaim(item)}
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-all"
              >
                {buying === item.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}
                {item.dailyFreeClaimed ? 'Już odebrano dziś' : 'Odbierz za darmo'}
              </button>
            ) : item.owned && !isConsumable(item) ? (
              <button
                disabled={item.isEquipped || !['avatar_frame', 'profile_theme', 'title'].includes(item.category)}
                onClick={() => onEquip(item)}
                className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-all"
              >
                {item.isEquipped ? '✓ Założone' : 'Załóż'}
              </button>
            ) : (
              <button
                disabled={!!((item.owned && !isConsumable(item)) || buying === item.id || !canAfford || dependencyMissing)}
                onClick={() => onBuy(item)}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-all"
              >
                {buying === item.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShoppingCart className="h-4 w-4" />
                )}
                {!canAfford ? 'Za mało środków' : isConsumable(item) && item.owned ? `Kup jeszcze (x${item.quantity})` : 'Kup teraz'}
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function ShopPage() {
  const router = useRouter()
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
  // Collapsible sidebar sections
  const [openRarity, setOpenRarity] = useState(true)
  const [openWaluta, setOpenWaluta] = useState(true)
  const [openCena, setOpenCena] = useState(true)
  const [openDodatkowe, setOpenDodatkowe] = useState(false)

  const resetAt = shopData?.resetAt ?? new Date(Date.now() + 86400000).toISOString()
  const countdown = useCountdown(resetAt)

  const loadData = useCallback(() => {
    Promise.all([
      fetch('/api/shop').then((r) => r.json()),
      fetch('/api/profile').then((r) => r.json()),
      fetch('/api/wishlist').then((r) => r.json()),
    ]).then(([sd, profileData, wishlistData]) => {
      setShopData(sd)
      setBalance({ coins: profileData.coins ?? 0, gems: profileData.gems ?? 0 })
      if (Array.isArray(wishlistData)) {
        setWishlistIds(new Set(wishlistData.map((i: { id: number }) => i.id)))
      }
      setLoading(false)
    })
  }, [])

  useEffect(() => { loadData() }, [loadData])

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
    // Sort: unclaimed daily-free first → available → unavailable → claimed daily-free last
    const sortWeight = (i: ShopItem) => {
      if (i.isDailyFree && !i.dailyFreeClaimed) return 0
      if (i.isDailyFree && i.dailyFreeClaimed) return 3
      if (i.inRotation) return 1
      return 2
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
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
          />
          <span className="text-slate-600 text-xs shrink-0">—</span>
          <input
            type="number"
            min={0}
            placeholder="Max"
            value={filterMaxPrice}
            onChange={(e) => setFilterMaxPrice(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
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
          <h1 className="text-2xl font-bold">Sklep</h1>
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
        <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-xl px-4 py-3">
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
              className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-indigo-900/80 to-violet-900/80 border border-indigo-500/20 p-6 flex items-center gap-6 cursor-pointer hover:border-indigo-500/40 transition-all"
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
                <h2 className="text-xl font-bold text-white truncate">{featured.name}</h2>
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
                    onClick={(e) => { e.stopPropagation(); handleBuy(featured) }}
                    className="flex items-center gap-2 bg-white text-slate-900 font-semibold px-4 py-2 rounded-xl hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm"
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
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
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
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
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
                      <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 space-y-4">
                        {SidebarFilters}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {subCategories.map((c) => (
                    <button key={c} onClick={() => setCategory(c)} className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${category === c ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>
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

                  return (
                    <div
                      key={item.id}
                      onClick={() => setPreviewItem(item)}
                      className={`relative bg-slate-900 rounded-xl p-4 flex flex-col gap-3 transition-all duration-200 cursor-pointer border ${
                        item.isDailyFree && !unavailable
                          ? 'ring-2 ring-emerald-500 border-emerald-500/30'
                          : 'border-slate-800'
                      } ${
                        unavailable
                          ? 'opacity-40 grayscale pointer-events-none'
                          : item.owned && !isConsumable(item)
                          ? 'opacity-70'
                          : 'hover:bg-slate-800 hover:shadow-lg hover:shadow-black/20 hover:-translate-y-0.5'
                      }`}
                    >
                      {/* Badges row */}
                      {unavailable && (
                        <div className="absolute top-2 right-2 bg-slate-700 text-slate-400 text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                          Niedostępne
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
                      <div className="w-14 h-14 bg-slate-800 rounded-xl flex items-center justify-center overflow-hidden mt-3">
                        {item.imageUrl ? (
                          <Image src={item.imageUrl} alt={item.name} width={56} height={56} className="object-contain" unoptimized />
                        ) : (
                          <span className="text-3xl">{item.icon}</span>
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
                              className={`p-1.5 rounded-lg border transition-all ${
                                wishlistIds.has(item.id)
                                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                                  : 'bg-slate-800 border-slate-700 text-slate-500 hover:text-amber-400 hover:border-amber-500/40'
                              }`}
                            >
                              <Star className={`h-3.5 w-3.5 ${wishlistIds.has(item.id) ? 'fill-amber-400' : ''}`} />
                            </button>
                          )}
                          {unavailable ? (
                            <button disabled className="flex items-center justify-center gap-1 bg-slate-800 text-slate-500 cursor-not-allowed text-xs font-semibold px-3 py-1.5 rounded-lg">
                              Niedostępne
                            </button>
                          ) : item.isDailyFree ? (
                            <button
                              disabled={item.dailyFreeClaimed || buying === item.id}
                              onClick={() => handleClaim(item)}
                              className="flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                            >
                              {buying === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : item.dailyFreeClaimed ? 'Odebrano' : 'Odbierz'}
                            </button>
                          ) : item.owned && !isConsumable(item) ? (
                            <button
                              disabled={item.isEquipped || !['avatar_frame', 'profile_theme', 'title'].includes(item.category)}
                              onClick={() => handleEquip(item)}
                              className="flex items-center justify-center gap-1 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                            >
                              {item.isEquipped ? 'Założone' : 'Załóż'}
                            </button>
                          ) : (
                            <button
                              disabled={buying === item.id || !canAfford}
                              onClick={() => handleBuy(item)}
                              className="flex items-center justify-center gap-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                            >
                              {buying === item.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : !canAfford ? (
                                'Za mało'
                              ) : (
                                'Kup'
                              )}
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
          />
        )}
      </AnimatePresence>
    </div>
  )
}
