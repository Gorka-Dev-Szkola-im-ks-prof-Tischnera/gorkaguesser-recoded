'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { openWhy } from '@/components/redesign/app/guest'
import { usePlayer } from '@/components/redesign/app/player'
import { say } from '@/components/redesign/app/say'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { openChest, openDrink, openWear, useChestStore } from '@/features/loot'
import { NO_COSMETICS } from '@/lib/playerCosmetics'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import { sfx } from '@/lib/redesign/sfx'
import { withOff, withOn } from './look'
import { send } from './send'
import { asPrice, isSupply } from './shopCatalog'
import type { Price, ShopBundle, ShopData, ShopItem } from './types'

/** What has changed since the server made the listing. It is dropped when the next one comes. */
interface Since {
  listing: ShopData | null
  /** how many more of each thing */
  got: Readonly<Record<number, number>>
  /** daily ones taken */
  taken: readonly number[]
  /** what is on now, by category: a thing, or null when it was taken off */
  on: Readonly<Record<string, ShopItem | null>>
}
const nothing = (listing: ShopData | null): Since => ({ listing, got: {}, taken: [], on: {} })

/** How long "KUPIONE!" lies over the picture. */
const STAMP_MS = 1500

/** One thing's place in a list: items and bundles have numbers of their own. */
export const itemKey = (id: number) => `i${id}`
export const bundleKey = (id: string) => `b${id}`

/**
 * What the player has and what they do in the shop. The page brings the listing from the server; every purchase shows at once and then the
 * page is made again, so what is on the screen always ends as the server's truth. The server counts every price itself.
 */
export function useShop(listing: ShopData | null, wishes: readonly number[]) {
  const router = useRouter()
  const player = usePlayer()
  const { coins, gems, bump } = useAppState()
  const [refreshing, startRefresh] = useTransition()
  const refresh = useCallback(() => startRefresh(() => router.refresh()), [router])

  const [since, setSince] = useState(() => nothing(listing))
  if (since.listing !== listing) setSince(nothing(listing))
  const [wished, setWished] = useState({ from: wishes, ids: new Set(wishes) })
  if (wished.from !== wishes) setWished({ from: wishes, ids: new Set(wishes) })
  const [busy, setBusy] = useState(false)
  const [stamp, setStamp] = useState<{ key: string; word: string } | null>(null)

  const update = useCallback((item: ShopItem): ShopItem => {
    const more = since.got[item.id] ?? 0
    const on = since.on[item.category]
    if (!more && on === undefined && !since.taken.includes(item.id)) return item
    return {
      ...item,
      owned: item.owned || more > 0,
      quantity: isSupply(item) ? item.quantity + more : item.quantity || Math.min(1, more),
      dailyFreeClaimed: item.dailyFreeClaimed || since.taken.includes(item.id),
      isEquipped: on === undefined ? item.isEquipped : on?.id === item.id,
    }
  }, [since])

  const items = useMemo(() => (listing?.items ?? []).map(update), [listing, update])
  const past = useMemo(() => (listing?.past ?? []).map(update), [listing, update])
  const bundles = useMemo(() => {
    const bought = (id: number) => (since.got[id] ?? 0) > 0
    return (listing?.bundles ?? []).map((bundle) =>
      bundle.items.some((i) => !i.owned && bought(i.id))
        ? { ...bundle, items: bundle.items.map((i) => (bought(i.id) ? { ...i, owned: true } : i)), ownedAll: bundle.items.every((i) => i.owned || bought(i.id)) }
        : bundle,
    )
  }, [listing, since.got])

  /** What the player wears, with what they have just put on or taken off. */
  const look = useMemo(
    () => Object.entries(since.on).reduce((worn, [category, item]) => (item ? withOn(worn, item) : withOff(worn, category)), player?.cosmetics ?? NO_COSMETICS),
    [player, since.on],
  )

  const purse = useMemo<Price | null>(() => (player ? { coins, gems } : null), [player, coins, gems])

  // A chest from the backpack is opened over the page; what it leaves behind is one chest less.
  const chestOpen = useChestStore((s) => s.phase !== 'idle')
  const wasOpen = useRef(false)
  /** The last "take it off" on its way: "Cofnij" waits for it, or the two could arrive the other way round. */
  const takingOff = useRef<Promise<unknown> | null>(null)
  useEffect(() => {
    if (wasOpen.current && !chestOpen) refresh()
    wasOpen.current = chestOpen
  }, [chestOpen, refresh])

  /** One request at a time, and only for somebody who has an account. */
  async function change<T>(run: () => Promise<T>) {
    if (!player) return openWhy('buy')
    if (busy) return
    setBusy(true)
    await run()
    setBusy(false)
  }

  function refused(answer: { error: string; status: number }) {
    say(answer.error, { bad: true })
    // The offer has changed under the player's hands: show the one that is true.
    if (answer.status >= 400 && answer.status < 500) refresh()
  }

  function arrived(ids: readonly number[], paid: Price, key: string) {
    const free = !paid.coins && !paid.gems
    setSince((s) => ({ ...s, got: ids.reduce((got, id) => ({ ...got, [id]: (got[id] ?? 0) + 1 }), s.got) }))
    sfx.play(free ? 'claim' : 'buy')
    if (!free) {
      bump({ coins: -paid.coins, gems: -paid.gems })
      if (!prefersReducedMotion()) sfx.roll(600)
    }
    setStamp({ key, word: free ? 'ODEBRANE!' : 'KUPIONE!' })
    window.setTimeout(() => setStamp(null), STAMP_MS)
    refresh()
  }

  const buy = (item: ShopItem) => change(async () => {
    const answer = await send('POST', '/api/shop/buy', { itemId: item.id })
    if (!answer.ok) return refused(answer)
    arrived([item.id], asPrice(item), itemKey(item.id))
  })

  const buyBundle = (bundle: ShopBundle) => change(async () => {
    const answer = await send<{ price: Price; itemIds: number[] }>('POST', '/api/shop/bundle', { bundleId: bundle.id })
    if (!answer.ok) return refused(answer)
    arrived(answer.data.itemIds, answer.data.price, bundleKey(bundle.id))
  })

  const claim = (item: ShopItem) => change(async () => {
    const answer = await send('POST', `/api/shop/daily-free/${item.id}`)
    if (!answer.ok) return refused(answer)
    setSince((s) => ({ ...s, taken: [...s.taken, item.id] }))
    arrived([item.id], { coins: 0, gems: 0 }, itemKey(item.id))
  })

  const nowOn = (category: string, item: ShopItem | null) => setSince((s) => ({ ...s, on: { ...s.on, [category]: item } }))

  const wear = (item: ShopItem) => openWear({
    item,
    onDone: () => {
      nowOn(item.category, item)
      refresh()
    },
  })

  async function putBack(item: ShopItem) {
    nowOn(item.category, item)
    sfx.play('stick')
    await takingOff.current
    const answer = await send('POST', '/api/shop/equip', { itemId: item.id })
    if (!answer.ok) say(answer.error, { bad: true })
    refresh()
  }

  const takeOff = (item: ShopItem) => change(async () => {
    nowOn(item.category, null)
    say(`Zdjęte: ${item.name}`, { undo: () => void putBack(item), sound: 'close' })
    const sent = send('POST', '/api/shop/unequip', { category: item.category })
    takingOff.current = sent
    const answer = await sent
    if (answer.ok) return refresh()
    nowOn(item.category, item)
    say(answer.error, { bad: true })
  })

  /** Drink a boost, or open a chest: the row of the backpack is looked up, because the listing does not know it. */
  const use = (item: ShopItem) => change(async () => {
    if (item.category === 'boost') return openDrink({ item, quantity: item.quantity, onDone: refresh })
    const chests = await fetch('/api/chests', { cache: 'no-store' }).then((r) => (r.ok ? (r.json() as Promise<{ owned: { inventoryId: number; itemId: number }[] }>) : null)).catch(() => null)
    const mine = chests?.owned.find((chest) => chest.itemId === item.id)
    if (!mine) return say('Nie udało się znaleźć tej skrzynki. Spróbuj jeszcze raz.', { bad: true })
    await openChest('shop', mine.inventoryId)
  })

  async function wish(item: Pick<ShopItem, 'id' | 'name'>) {
    if (!player) return openWhy('buy')
    const add = !wished.ids.has(item.id)
    const set = (on: boolean) => setWished((w) => {
      const ids = new Set(w.ids)
      if (on) ids.add(item.id)
      else ids.delete(item.id)
      return { ...w, ids }
    })
    set(add)
    const answer = await send(add ? 'POST' : 'DELETE', `/api/wishlist/${item.id}`)
    if (answer.ok) return
    set(!add)
    say(answer.error, { bad: true })
  }

  return { player, items, past, bundles, look, purse, wished: wished.ids, busy, refreshing, stamp, refresh, buy, buyBundle, claim, wear, takeOff, use, wish }
}

export type Shop = ReturnType<typeof useShop>
