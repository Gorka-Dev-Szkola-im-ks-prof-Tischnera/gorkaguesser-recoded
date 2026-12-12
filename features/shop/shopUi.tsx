'use client'

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { GGCurrencyIcon, GGNum } from '@/components/gg'
import { cn } from '@/lib/utils'
import { fmt, rarityStyle } from '@/features/shop/shopCatalog'
import type { Price } from '@/features/shop/types'

/** "05:12:33" until `targetIso`, ticking once a second (text only, no motion). */
export function useCountdown(targetIso: string | null) {
  const [timeLeft, setTimeLeft] = useState('')
  useEffect(() => {
    if (!targetIso) return
    function update() {
      const diff = new Date(targetIso as string).getTime() - Date.now()
      if (diff <= 0) { setTimeLeft('00:00:00'); return }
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

/** A media query as live state; false on the server and during hydration. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    const mq = window.matchMedia(query)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [query])
  const read = useCallback(() => window.matchMedia(query).matches, [query])
  return useSyncExternalStore(subscribe, read, () => false)
}

/** Two-column shop with the sticky try-on. */
export const DESKTOP_QUERY = '(min-width: 1024px)'
/** A real hover (mouse or trackpad), where hovering a card previews it. */
export const HOVER_QUERY = '(hover: hover) and (pointer: fine)'

/** One price: a coin or gem chip with ink text, legible on light and dark. */
export function PriceTag({
  amount,
  currency,
  was,
  size = 'md',
  className,
}: {
  amount: number
  currency: string
  /** Pre-sale price, struck through. */
  was?: number | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const kind = currency === 'gems' ? 'gems' : 'coins'
  const icon = size === 'lg' ? 20 : size === 'sm' ? 14 : 16
  return (
    <span className={cn('gg-price', `gg-price--${kind}`, `gg-price--${size}`, className)}>
      {was != null && was !== amount && (
        <span className="gg-price__was" aria-label={`zamiast ${fmt(was)}`}>{fmt(was)}</span>
      )}
      <GGCurrencyIcon kind={kind} size={icon} />
      <GGNum>{fmt(amount)}</GGNum>
    </span>
  )
}

/** A two-currency price (bundles): coins and gems side by side, zero parts hidden. */
export function DualPrice({ price, was, size = 'md' }: { price: Price; was?: Price | null; size?: 'sm' | 'md' | 'lg' }) {
  const parts: { currency: 'coins' | 'gems'; amount: number; was: number | null }[] = []
  if (price.coins > 0 || (was?.coins ?? 0) > 0) parts.push({ currency: 'coins', amount: price.coins, was: was?.coins ?? null })
  if (price.gems > 0 || (was?.gems ?? 0) > 0) parts.push({ currency: 'gems', amount: price.gems, was: was?.gems ?? null })
  if (parts.length === 0) return <span className="gg-shop-label">Za darmo</span>
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {parts.map((p) => (
        <PriceTag key={p.currency} amount={p.amount} currency={p.currency} was={p.was} size={size} />
      ))}
    </span>
  )
}

/** Rarity tape at the 11 px label size. */
export function RarityTape({ rarity, className }: { rarity: string; className?: string }) {
  const r = rarityStyle(rarity)
  return (
    <span className={cn('gg-shop-rarity', className)} style={{ background: r.bg, color: r.ink }}>
      {r.label}
    </span>
  )
}

/** Small loud sticker on a card corner: Nowość, -20%, Gratis. */
export function ShopBadge({
  tone,
  children,
  className,
}: {
  tone: 'pink' | 'yellow' | 'lime' | 'cyan' | 'ink' | 'paper'
  children: React.ReactNode
  className?: string
}) {
  return <span className={cn('gg-shop-badge', `gg-shop-badge--${tone}`, className)}>{children}</span>
}
