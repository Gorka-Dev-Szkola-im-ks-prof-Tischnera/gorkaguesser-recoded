'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ggRewardToast } from '@/components/gg/GGRewardToast'
import { burstAt } from '@/features/rewards/burstAt'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import { LOGIN_HREF } from '@/features/shop/GuestCTAs'
import { effectivePrice, isConsumable } from '@/features/shop/shopCatalog'
import { lookFromWardrobe } from '@/features/shop/look'
import type { Balance, EquipSlot, ShopBundle, ShopData, ShopItem, Wardrobe } from '@/features/shop/types'
import { useShopSeed } from '@/features/shop/ShopSeed'

/** Who is shopping, for the try-on and the card art. Null for a guest. */
export interface ShopIdentity {
  name: string
  username: string
  avatarUrl: string | null
  level: number
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

async function postJson(url: string, body?: unknown): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
    return { ok: res.ok, data }
  } catch {
    return { ok: false, data: { error: 'Brak połączenia. Spróbuj jeszcze raz.' } }
  }
}

function errorText(data: Record<string, unknown>): string {
  return typeof data.error === 'string' ? data.error : 'Coś poszło nie tak. Spróbuj jeszcze raz.'
}

/** A small celebratory burst from the middle of the screen; burstAt skips it under reduced motion. */
function celebrate() {
  if (typeof window === 'undefined') return
  burstAt(window.innerWidth / 2, window.innerHeight / 2, { count: 8, distance: 70 })
}

/**
 * Everything the shop reads and writes.
 *
 * Reads: GET /api/shop (public), and for a signed-in player GET
 * /api/shop/wardrobe (balance, identity, owned and equipped) and GET
 * /api/wishlist. A guest never calls the authed endpoints, so the page never
 * collects a 401.
 *
 * Writes go to the existing routes, which compute every price on the server:
 * buy, bundle, equip, unequip, daily-free, wishlist. After each, the numbers
 * are patched locally at once, the HUD is bumped, and then everything is
 * re-read quietly so the screen ends on the server's truth.
 */
export function useShopData() {
  const router = useRouter()
  const app = useAppStateOptional()
  const { status } = useSession()
  const guest = status === 'unauthenticated'
  const signedIn = status === 'authenticated'

  // A guest's listing arrives with the HTML (app/(app)/shop/layout.tsx).
  const seed = useShopSeed()
  const [data, setData] = useState<ShopData | null>(seed)
  const [wardrobe, setWardrobe] = useState<Wardrobe | null>(null)
  const [wishlistIds, setWishlistIds] = useState<Set<number>>(() => new Set())
  const [failed, setFailed] = useState(false)
  /** 'item:12', 'bundle:chemik', 'equip:12' while a request runs. */
  const [busy, setBusy] = useState<string | null>(null)
  const loadSeq = useRef(0)
  const hasData = useRef(seed !== null)

  const load = useCallback(async (authed: boolean) => {
    const seq = ++loadSeq.current
    const [shop, ward, wish] = await Promise.all([
      getJson<ShopData>('/api/shop'),
      authed ? getJson<Wardrobe>('/api/shop/wardrobe') : Promise.resolve(null),
      authed ? getJson<{ id: number }[]>('/api/wishlist') : Promise.resolve(null),
    ])
    if (seq !== loadSeq.current) return
    if (shop && Array.isArray(shop.items)) {
      hasData.current = true
      setData(shop)
      setFailed(false)
    } else if (!hasData.current) {
      setFailed(true)
    }
    if (ward && ward.user) setWardrobe(ward)
    if (Array.isArray(wish)) setWishlistIds(new Set(wish.map((w) => w.id)))
  }, [])

  useEffect(() => {
    if (status === 'loading') return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fire-on-mount fetch; load() only sets state after its awaits, as in features/profile/FriendsPanel.tsx
    void load(status === 'authenticated')
  }, [status, load])

  // A new shelf at the rotation: re-read a second after it turns over.
  const resetAt = data?.rotation?.resetAt ?? data?.resetAt ?? null
  useEffect(() => {
    if (!resetAt) return
    const ms = new Date(resetAt).getTime() - Date.now()
    if (!Number.isFinite(ms) || ms <= 0 || ms > 2_000_000_000) return
    const id = setTimeout(() => { void load(signedIn) }, ms + 1000)
    return () => clearTimeout(id)
  }, [resetAt, load, signedIn])

  const retry = useCallback(() => {
    setFailed(false)
    void load(signedIn)
  }, [load, signedIn])

  const refresh = useCallback(() => {
    void load(signedIn)
    router.refresh()
  }, [load, signedIn, router])

  const balance: Balance = useMemo(
    () => (wardrobe ? { coins: wardrobe.user.coins, gems: wardrobe.user.gems } : { coins: 0, gems: 0 }),
    [wardrobe],
  )

  const me: ShopIdentity | null = useMemo(() => {
    if (!wardrobe) return null
    const u = wardrobe.user
    return { name: u.displayName || u.username, username: u.username, avatarUrl: u.avatarUrl, level: u.level }
  }, [wardrobe])

  const baseLook = useMemo(() => lookFromWardrobe(wardrobe), [wardrobe])

  const spend = useCallback((coins: number, gems: number) => {
    setWardrobe((w) => (w ? { ...w, user: { ...w.user, coins: Math.max(0, w.user.coins - coins), gems: Math.max(0, w.user.gems - gems) } } : w))
    app?.bump({ coins: -coins, gems: -gems })
  }, [app])

  const markOwned = useCallback((ids: number[]) => {
    const set = new Set(ids)
    setData((d) => d ? {
      ...d,
      items: d.items.map((i) => set.has(i.id)
        ? { ...i, owned: true, quantity: i.quantity + (isConsumable(i) ? 1 : 0) || 1 }
        : i),
    } : d)
  }, [])

  const goLogin = useCallback(() => { router.push(LOGIN_HREF) }, [router])

  /** Buy one item. Resolves true on success. */
  const buy = useCallback(async (item: ShopItem): Promise<boolean> => {
    if (!signedIn) { goLogin(); return false }
    setBusy(`item:${item.id}`)
    try {
      const { ok, data: res } = await postJson('/api/shop/buy', { itemId: item.id })
      if (!ok) { toast.error(errorText(res)); return false }
      const cost = effectivePrice(item)
      spend(item.currency === 'coins' ? cost : 0, item.currency === 'gems' ? cost : 0)
      markOwned([item.id])
      toast.success(`Kupione: ${item.name}`)
      celebrate()
      refresh()
      return true
    } finally {
      setBusy(null)
    }
  }, [signedIn, goLogin, spend, markOwned, refresh])

  /** Buy a bundle's missing items at the bundle price. */
  const buyBundle = useCallback(async (bundle: ShopBundle): Promise<boolean> => {
    if (!signedIn) { goLogin(); return false }
    setBusy(`bundle:${bundle.id}`)
    try {
      const { ok, data: res } = await postJson('/api/shop/bundle', { bundleId: bundle.id })
      if (!ok) { toast.error(errorText(res)); return false }
      const paid = (res.price as { coins?: number; gems?: number } | undefined) ?? bundle.price
      spend(paid.coins ?? 0, paid.gems ?? 0)
      const ids = Array.isArray(res.itemIds) ? (res.itemIds as number[]) : bundle.itemIds
      markOwned(ids)
      ggRewardToast({ tape: 'Zestaw', title: 'Kupione!', item: bundle.name })
      celebrate()
      refresh()
      return true
    } finally {
      setBusy(null)
    }
  }, [signedIn, goLogin, spend, markOwned, refresh])

  const setEquipped = useCallback((category: string, itemId: number | null) => {
    setData((d) => d ? {
      ...d,
      items: d.items.map((i) => i.category === category ? { ...i, isEquipped: itemId !== null && i.id === itemId } : i),
    } : d)
    setWardrobe((w) => w ? {
      ...w,
      equipped: { ...w.equipped, [category as EquipSlot]: itemId },
      inventory: w.inventory.map((e) => e.item.category === category ? { ...e, isEquipped: e.itemId === itemId } : e),
    } : w)
  }, [])

  const equip = useCallback(async (item: Pick<ShopItem, 'id' | 'name' | 'category'>): Promise<boolean> => {
    if (!signedIn) { goLogin(); return false }
    setBusy(`equip:${item.id}`)
    try {
      const { ok, data: res } = await postJson('/api/shop/equip', { itemId: item.id })
      if (!ok) { toast.error(errorText(res)); return false }
      setEquipped(item.category, item.id)
      toast.success(`Założone: ${item.name}`)
      router.refresh()
      return true
    } finally {
      setBusy(null)
    }
  }, [signedIn, goLogin, setEquipped, router])

  const unequip = useCallback(async (item: Pick<ShopItem, 'id' | 'name' | 'category'>): Promise<boolean> => {
    if (!signedIn) { goLogin(); return false }
    setBusy(`equip:${item.id}`)
    try {
      const { ok, data: res } = await postJson('/api/shop/unequip', { category: item.category })
      if (!ok) { toast.error(errorText(res)); return false }
      setEquipped(item.category, null)
      toast.success(`Zdjęte: ${item.name}`)
      router.refresh()
      return true
    } finally {
      setBusy(null)
    }
  }, [signedIn, goLogin, setEquipped, router])

  const claim = useCallback(async (item: ShopItem): Promise<boolean> => {
    if (!signedIn) { goLogin(); return false }
    setBusy(`item:${item.id}`)
    try {
      const { ok, data: res } = await postJson(`/api/shop/daily-free/${item.id}`)
      if (!ok) { toast.error(errorText(res)); return false }
      setData((d) => d ? {
        ...d,
        items: d.items.map((i) => i.id === item.id ? { ...i, dailyFreeClaimed: true, owned: true, quantity: i.quantity + 1 } : i),
      } : d)
      ggRewardToast({ tape: 'Gratis na dziś', title: 'Odebrane!', item: item.name })
      refresh()
      return true
    } finally {
      setBusy(null)
    }
  }, [signedIn, goLogin, refresh])

  const toggleWishlist = useCallback(async (item: Pick<ShopItem, 'id'>) => {
    if (!signedIn) { goLogin(); return }
    const has = wishlistIds.has(item.id)
    const res = await fetch(`/api/wishlist/${item.id}`, { method: has ? 'DELETE' : 'POST' }).catch(() => null)
    if (!res || !res.ok) {
      const j = res ? await res.json().catch(() => ({})) : {}
      toast.error(errorText(j as Record<string, unknown>))
      return
    }
    setWishlistIds((prev) => {
      const next = new Set(prev)
      if (has) next.delete(item.id)
      else next.add(item.id)
      return next
    })
    toast.success(has ? 'Usunięte z listy życzeń' : 'Dodane do listy życzeń')
  }, [signedIn, goLogin, wishlistIds])

  return {
    status,
    guest,
    signedIn,
    loading: !data && !failed,
    failed,
    retry,
    data,
    items: data?.items ?? [],
    bundles: data?.bundles ?? [],
    season: data?.season ?? null,
    newSeason: data?.newSeason ?? null,
    resetAt,
    userStats: data?.userStats ?? null,
    wardrobe,
    balance,
    me,
    baseLook,
    wishlistIds,
    busy,
    buy,
    buyBundle,
    equip,
    unequip,
    claim,
    toggleWishlist,
    goLogin,
    /** Patch balance after a gift (GiftFlowModal already charged it). */
    setBalance: (b: Balance) => setWardrobe((w) => (w ? { ...w, user: { ...w.user, coins: b.coins, gems: b.gems } } : w)),
  }
}

export type ShopState = ReturnType<typeof useShopData>
