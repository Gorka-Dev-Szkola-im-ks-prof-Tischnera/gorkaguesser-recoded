'use client'

import { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import { toast } from 'sonner'
import { ggArt } from '@/lib/ggAssets'
import { GGChip, GGCurrencyIcon, GGMeta, GGModal, GGNum, GGPanel } from '@/components/gg'
import { ITEM_CARD } from './ItemArt'

interface ShopItem { id: number; name: string; icon: string; imageUrl?: string | null; price: number; currency: string }

export function WishlistPanel({ cardStyle }: { cardStyle: React.CSSProperties | undefined }) {
  const [wishlist, setWishlist] = useState<ShopItem[]>([])
  const [showShopPicker, setShowShopPicker] = useState(false)
  const [shopItems, setShopItems] = useState<ShopItem[]>([])

  const fetchWishlist = useCallback(async () => {
    const res = await fetch('/api/wishlist')
    if (res.ok) setWishlist(await res.json())
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fire-on-mount fetch, same shape as the page's own pre-refactor effect
    fetchWishlist()
  }, [fetchWishlist])

  async function removeWishlistItem(itemId: number) {
    await fetch(`/api/wishlist/${itemId}`, { method: 'DELETE' })
    setWishlist((prev) => prev.filter((i) => i.id !== itemId))
  }

  async function addToWishlist(itemId: number) {
    const res = await fetch(`/api/wishlist/${itemId}`, { method: 'POST' })
    if (res.ok) {
      toast.success('Dodano do listy życzeń')
      fetchWishlist()
      setShowShopPicker(false)
    } else {
      const j = await res.json()
      toast.error(j.error)
    }
  }

  async function openShopPicker() {
    const res = await fetch('/api/shop')
    if (res.ok) {
      const data = await res.json()
      const allItems: ShopItem[] = data.items ?? data
      const wishlistIds = new Set(wishlist.map((w) => w.id))
      setShopItems(allItems.filter((i) => !wishlistIds.has(i.id)))
    }
    setShowShopPicker(true)
  }

  return (
    <>
      {/* Lista życzeń */}
      <GGPanel
        tilt="l"
        title="Lista życzeń"
        action={
          wishlist.length < 10 ? (
            <button
              type="button"
              onClick={openShopPicker}
              className="cursor-pointer border-2 border-[#141118] bg-[var(--gg-yellow)] px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] transition-transform duration-150 hover:-translate-y-0.5"
            >
              + ze sklepu
            </button>
          ) : (
            <GGChip tone="cream" className="shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">10/10</GGChip>
          )
        }
      >
        <div style={cardStyle}>
          {wishlist.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggArt('emptyBag')} alt="" aria-hidden draggable={false} className="w-[70px]" />
              <GGMeta>PUSTA LISTA</GGMeta>
            </div>
          ) : (
            wishlist.map((item) => (
              <div key={item.id} className="flex items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-2.5 last:border-0">
                <span className="flex h-8 w-8 flex-none items-center justify-center overflow-hidden border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[2px_2px_0_var(--gg-shadow)]">
                  {item.imageUrl ? (
                    <Image src={item.imageUrl} alt="" width={28} height={28} className="object-contain" unoptimized />
                  ) : (
                    <span aria-hidden className="text-base leading-none">{item.icon}</span>
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">{item.name}</span>
                <span className={`inline-flex flex-none items-center gap-1 ${item.currency === 'coins' ? 'text-[var(--gg-yellow)]' : 'text-[var(--gg-cyan)]'}`}>
                  <GGCurrencyIcon kind={item.currency === 'coins' ? 'coins' : 'gems'} size={12} />
                  <GGNum className="text-[13px]">{item.price.toLocaleString('pl-PL')}</GGNum>
                </span>
                <button
                  type="button"
                  onClick={() => removeWishlistItem(item.id)}
                  aria-label={`Usuń ${item.name} z listy życzeń`}
                  className="cursor-pointer border-0 bg-transparent p-0 font-mono text-sm font-bold text-[var(--gg-meta)] transition-colors hover:text-[var(--gg-pink)]"
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>
      </GGPanel>

      {/* ── Shop picker modal ─────────────────────────────────────────── */}
      {showShopPicker && (
        <GGModal title="Dodaj do listy życzeń" onClose={() => setShowShopPicker(false)} width={520}>
          <div className="p-5">
            {shopItems.length === 0 ? (
              <GGMeta>BRAK PRZEDMIOTÓW DO DODANIA</GGMeta>
            ) : (
              <div className="grid max-h-[60vh] grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3.5 overflow-y-auto pr-1">
                {shopItems.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addToWishlist(item.id)}
                    className={`${ITEM_CARD} cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 ${i % 2 ? 'rotate-[0.8deg]' : '-rotate-[0.8deg]'}`}
                  >
                    <span className="flex h-11 w-11 flex-none items-center justify-center overflow-hidden border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] text-xl shadow-[2px_2px_0_var(--gg-shadow)]">
                      {item.imageUrl ? (
                        <Image src={item.imageUrl} alt="" width={40} height={40} className="object-contain" unoptimized />
                      ) : (
                        item.icon
                      )}
                    </span>
                    <span className="line-clamp-2 font-ui text-xs font-bold leading-tight text-[var(--gg-ink)]">{item.name}</span>
                    <span className={`inline-flex items-center gap-1 ${item.currency === 'coins' ? 'text-[var(--gg-yellow)]' : 'text-[var(--gg-cyan)]'}`}>
                      <GGCurrencyIcon kind={item.currency === 'coins' ? 'coins' : 'gems'} size={12} />
                      <GGNum className="text-[13px]">{item.price.toLocaleString('pl-PL')}</GGNum>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </GGModal>
      )}
    </>
  )
}
