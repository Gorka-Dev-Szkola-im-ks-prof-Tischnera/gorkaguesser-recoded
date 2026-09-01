'use client'

import Image from 'next/image'
import { getFontFamily } from '@/lib/shopFonts'
import { UserAvatar } from '@/components/UserAvatar'
import TitleBadge from '@/components/TitleBadge'
import { ThemePreviewMini } from '@/components/ThemePreviewCard'
import type { InventoryItem } from './types'

/* The design's die-cut inventory card. */
export const ITEM_CARD =
  'flex flex-col items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-3.5 text-center shadow-[3px_4px_0_var(--gg-shadow)]'

/* The art well from the shop card, reused so an owned cosmetic looks in the
   backpack exactly like it looked on the shelf — a real preview, never the
   raw emoji, which is now only the last-resort fallback. */
const ART_WELL =
  'gg-graph flex flex-none items-center justify-center border-[3px] border-[var(--gg-edge)] shadow-[3px_4px_0_var(--gg-shadow)]'

export function ItemArt({ inv, size = 84 }: { inv: InventoryItem; size?: number }) {
  const it = inv.item
  const box: React.CSSProperties = { width: size, height: size }

  if (it.category === 'avatar_frame' && !it.imageUrl) {
    return (
      <span className={ART_WELL} style={box}>
        <UserAvatar username="A" size={Math.round(size * 0.6)} frameEffect={it.frameEffect} />
      </span>
    )
  }

  if (it.category === 'title') {
    return (
      <span className={`${ART_WELL} w-full overflow-hidden px-2`} style={{ height: size }}>
        <TitleBadge name={it.name} icon={it.icon} effect={it.titleEffect} size="md" />
      </span>
    )
  }

  if (it.category === 'font' && !it.imageUrl) {
    return (
      <span className={ART_WELL} style={box}>
        <span
          style={{
            fontFamily: getFontFamily(it.name),
            fontSize: Math.round(size * 0.45),
            lineHeight: 1,
            fontWeight: 700,
            color: 'var(--gg-ink)',
          }}
        >
          Aa
        </span>
      </span>
    )
  }

  if (it.category === 'profile_theme' && !it.imageUrl) {
    return (
      <span className="flex flex-none shadow-[3px_4px_0_var(--gg-shadow)]" style={box}>
        <ThemePreviewMini name={it.name} />
      </span>
    )
  }

  if (it.imageUrl) {
    return (
      <span className={ART_WELL} style={box}>
        <Image
          src={it.imageUrl}
          alt=""
          width={size - 16}
          height={size - 16}
          className="object-contain drop-shadow-[2px_3px_0_var(--gg-shadow)]"
          unoptimized
        />
      </span>
    )
  }

  return (
    <span className={ART_WELL} style={box}>
      <span aria-hidden className="leading-none" style={{ fontSize: Math.round(size * 0.5) }}>
        {it.icon}
      </span>
    </span>
  )
}
