'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import Image from 'next/image'
import { ShoppingBag, Loader2, ShoppingCart, Star } from 'lucide-react'

interface ShopItem {
  id: number
  name: string
  description: string
  icon: string
  category: string
  price: number
  currency: string
  onSale: boolean
  salePercent: number
  originalPrice: number | null
  stock: number
  owned: boolean
}

interface Balance {
  coins: number
  gems: number
}

const CATEGORY_LABELS: Record<string, string> = {
  all: 'Wszystko',
  avatar_frame: 'Ramki avatara',
  profile_theme: 'Motywy profilu',
  boost: 'Boosty',
  cosmetic: 'Kosmetyki',
}

function effectivePrice(item: ShopItem) {
  return item.onSale ? Math.round(item.price * (1 - item.salePercent / 100)) : item.price
}

export default function ShopPage() {
  const router = useRouter()
  const [items, setItems] = useState<ShopItem[]>([])
  const [balance, setBalance] = useState<Balance>({ coins: 0, gems: 0 })
  const [loading, setLoading] = useState(true)
  const [buying, setBuying] = useState<number | null>(null)
  const [category, setCategory] = useState('all')
  const [wishlistIds, setWishlistIds] = useState<Set<number>>(new Set())

  useEffect(() => {
    Promise.all([
      fetch('/api/shop').then((r) => r.json()),
      fetch('/api/profile').then((r) => r.json()),
      fetch('/api/wishlist').then((r) => r.json()),
    ]).then(([shopData, profileData, wishlistData]) => {
      setItems(shopData)
      setBalance({ coins: profileData.coins ?? 0, gems: profileData.gems ?? 0 })
      if (Array.isArray(wishlistData)) {
        setWishlistIds(new Set(wishlistData.map((i: { id: number }) => i.id)))
      }
      setLoading(false)
    })
  }, [])

  async function toggleWishlist(item: ShopItem) {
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
        setItems((prev) => prev.map((i) => i.id === item.id ? { ...i, owned: true } : i))
        setBalance((b) =>
          item.currency === 'coins'
            ? { ...b, coins: b.coins - cost }
            : { ...b, gems: b.gems - cost },
        )
        router.refresh()
      } else {
        toast.error(j.error)
      }
    } finally {
      setBuying(null)
    }
  }

  const categories = ['all', ...Array.from(new Set(items.map((i) => i.category)))]
  const filtered = category === 'all' ? items : items.filter((i) => i.category === category)
  const featured = items.find((i) => i.onSale) ?? items[0]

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
            <Image src="/icons/Coins_money.png" alt="coins" width={18} height={18} className="w-4.5 h-4.5 object-contain" />
            <span className="font-bold text-amber-400 tabular-nums">{balance.coins.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-1.5 bg-slate-800 rounded-xl px-3 py-2">
            <Image src="/icons/Diamond_Gems.png" alt="gems" width={18} height={18} className="w-4.5 h-4.5 object-contain" />
            <span className="font-bold text-cyan-400 tabular-nums">{balance.gems}</span>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
        </div>
      ) : (
        <>
          {/* Featured item */}
          {featured && (
            <div className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-indigo-900/80 to-violet-900/80 border border-indigo-500/20 p-6 flex items-center gap-6">
              <div className="absolute inset-0 bg-gradient-to-br from-indigo-600/5 to-violet-600/5" />
              {featured.onSale && (
                <div className="absolute top-0 right-0 bg-rose-600 text-white text-xs font-bold px-3 py-1.5 rounded-bl-xl">
                  -{featured.salePercent}% PROMOCJA
                </div>
              )}
              <span className="relative z-10 text-6xl shrink-0">{featured.icon}</span>
              <div className="relative z-10 flex-1 min-w-0">
                <p className="text-xs font-semibold text-indigo-300 uppercase tracking-wider mb-1">
                  {featured.onSale ? 'Polecany — w promocji' : 'Polecany'}
                </p>
                <h2 className="text-xl font-bold text-white truncate">{featured.name}</h2>
                <p className="text-slate-300 text-sm mb-3 line-clamp-1">{featured.description}</p>
                <div className="flex items-center gap-3 flex-wrap">
                  <div>
                    {featured.onSale && (
                      <div className="flex items-center gap-1 text-slate-500 text-xs line-through">
                        <span>{featured.originalPrice}</span>
                        <Image src={featured.currency === 'coins' ? '/icons/Coins_money.png' : '/icons/Diamond_Gems.png'} alt="" width={12} height={12} className="w-3 h-3 object-contain opacity-60" />
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 font-bold text-lg text-white">
                      <span>{effectivePrice(featured)}</span>
                      <Image src={featured.currency === 'coins' ? '/icons/Coins_money.png' : '/icons/Diamond_Gems.png'} alt="" width={18} height={18} className="w-4.5 h-4.5 object-contain" />
                    </div>
                  </div>
                  <button
                    disabled={featured.owned || buying === featured.id}
                    onClick={() => handleBuy(featured)}
                    className="flex items-center gap-2 bg-white text-slate-900 font-semibold px-4 py-2 rounded-xl hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm"
                  >
                    {buying === featured.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <ShoppingCart className="h-4 w-4" />
                    )}
                    {featured.owned ? 'Posiadasz' : 'Kup teraz'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Category sidebar + grid */}
          <div className="lg:grid lg:grid-cols-[200px_1fr] gap-6">

            {/* Sidebar (desktop) */}
            <div className="hidden lg:block space-y-1">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 mb-3">Kategorie</p>
              {categories.map((c) => {
                const count = c === 'all' ? items.length : items.filter((i) => i.category === c).length
                return (
                  <button
                    key={c}
                    onClick={() => setCategory(c)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium text-left transition-all ${
                      category === c
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {CATEGORY_LABELS[c] ?? c}
                    <span className={`text-xs px-1.5 py-0.5 rounded-md font-semibold ${
                      category === c ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {count}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="space-y-4">
              {/* Category pills (mobile) */}
              <div className="lg:hidden flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {categories.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCategory(c)}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                      category === c
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                    }`}
                  >
                    {CATEGORY_LABELS[c] ?? c}
                  </button>
                ))}
              </div>

              {/* Item grid */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                {filtered.map((item) => {
                  const price = effectivePrice(item)
                  const canAfford = item.currency === 'coins'
                    ? balance.coins >= price
                    : balance.gems >= price
                  return (
                    <div
                      key={item.id}
                      className={`relative bg-slate-900 rounded-xl p-4 flex flex-col gap-3 transition-all duration-200 ${
                        item.owned
                          ? 'opacity-60'
                          : 'hover:bg-slate-800 hover:shadow-lg hover:shadow-black/20 hover:-translate-y-0.5'
                      }`}
                    >
                      {item.onSale && !item.owned && (
                        <div className="absolute top-2 right-2 bg-rose-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                          -{item.salePercent}%
                        </div>
                      )}
                      {item.owned && (
                        <div className="absolute top-2 right-2 bg-emerald-600/90 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                          ✓
                        </div>
                      )}
                      {/* Icon */}
                      <div className="w-14 h-14 bg-slate-800 rounded-xl flex items-center justify-center text-3xl">
                        {item.icon}
                      </div>
                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-100 text-sm leading-tight">{item.name}</p>
                        <p className="text-slate-500 text-xs mt-0.5 line-clamp-2">{item.description}</p>
                      </div>
                      {/* Price + buy */}
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          {item.onSale && (
                            <div className="flex items-center gap-0.5 text-slate-600 text-[10px] line-through">
                              <span>{item.originalPrice}</span>
                              <Image src={item.currency === 'coins' ? '/icons/Coins_money.png' : '/icons/Diamond_Gems.png'} alt="" width={10} height={10} className="w-2.5 h-2.5 object-contain opacity-60" />
                            </div>
                          )}
                          <div className={`flex items-center gap-1 font-bold text-sm ${item.currency === 'coins' ? 'text-amber-400' : 'text-cyan-400'}`}>
                            <span>{price}</span>
                            <Image src={item.currency === 'coins' ? '/icons/Coins_money.png' : '/icons/Diamond_Gems.png'} alt="" width={14} height={14} className="w-3.5 h-3.5 object-contain" />
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {!item.owned && (
                            <button
                              onClick={() => toggleWishlist(item)}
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
                          <button
                            disabled={item.owned || buying === item.id || !canAfford}
                            onClick={() => handleBuy(item)}
                            className="flex items-center justify-center gap-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                          >
                            {buying === item.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : item.owned ? (
                              'Posiadasz'
                            ) : !canAfford ? (
                              'Za mało'
                            ) : (
                              'Kup'
                            )}
                          </button>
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
    </div>
  )
}
