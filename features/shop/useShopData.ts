'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ggRewardToast } from '@/components/gg/GGRewardToast'
import { LOGIN_HREF } from '@/features/shop/GuestCTAs'
import { burstAt } from '@/features/rewards/burstAt'
import { effectivePrice, isConsumable } from '@/features/shop/shopCatalog'
import { useCountdown } from '@/features/shop/shopUi'
import type { GiftResult } from '@/features/gifting/types'
import type { Balance, ShopData, ShopItem, UserStats } from '@/features/shop/types'

/**
 * Session/guest detection, shop+profile+wishlist fetching with rotation-reset
 * auto-refresh, and the four server mutations (wishlist toggle, buy, claim,
 * equip) — plus the item-preview-modal state those mutations write into.
 */
export function useShopData() {
  const router = useRouter()
  const { data: session, status } = useSession()
  // `status` settles on 'authenticated' | 'unauthenticated'; guests get the full
  // catalogue with every action swapped for a login CTA.
  const guest = status === 'unauthenticated'
  const [shopData, setShopData] = useState<ShopData | null>(null)
  const [balance, setBalance] = useState<Balance>({ coins: 0, gems: 0 })
  const [loading, setLoading] = useState(true)
  const [buying, setBuying] = useState<number | null>(null)
  const [wishlistIds, setWishlistIds] = useState<Set<number>>(new Set())
  const [previewItem, setPreviewItem] = useState<ShopItem | null>(null)
  const [modalStartConfirm, setModalStartConfirm] = useState(false)
  const [userStats, setUserStats] = useState<UserStats | null>(null)
  const [giftItem, setGiftItem] = useState<ShopItem | null>(null)

  function openModal(item: ShopItem, confirm = false) {
    setPreviewItem(item)
    setModalStartConfirm(confirm)
  }

  /**
   * Start the gift flow for a tile. Deliberately free of any `owned` check —
   * buying an item for a friend has nothing to do with owning one yourself,
   * and pretending otherwise was the bug this flow replaces.
   */
  function openGift(item: ShopItem) {
    if (!session) {
      router.push(LOGIN_HREF)
      return
    }
    // The preview and the gift dialog are both modals; only one at a time.
    setPreviewItem(null)
    setGiftItem(item)
  }

  function closeGift() {
    setGiftItem(null)
  }

  /** The gift is already paid for server-side; just settle the local counters. */
  function handleGifted(gift: GiftResult) {
    setBalance(gift.balance)
  }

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
        // Small on purpose. Buying is a frequent action, so it gets a
        // fan a third the size of a chest's, not a ceremony.
        burstAt(window.innerWidth / 2, window.innerHeight / 2, { count: 8, distance: 70 })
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
        ggRewardToast({
          tape: 'Darmowy przedmiot',
          title: 'Odebrane!',
          item: item.name,
        })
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

  return {
    guest,
    shopData,
    balance,
    loading,
    buying,
    wishlistIds,
    previewItem,
    setPreviewItem,
    modalStartConfirm,
    openModal,
    giftItem,
    openGift,
    closeGift,
    handleGifted,
    userStats,
    resetAt,
    countdown,
    items,
    toggleWishlist,
    handleBuy,
    handleClaim,
    handleEquip,
  }
}
