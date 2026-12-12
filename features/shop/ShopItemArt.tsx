'use client'

import Image from 'next/image'
import { UserAvatar } from '@/components/UserAvatar'
import TitleBadge from '@/components/TitleBadge'
import { GuessPinDecor } from '@/components/guessPins'
import { ThemePreviewMini } from '@/components/ThemePreviewCard'
import { StyledName } from '@/components/names/StyledName'
import { getFontFamily } from '@/lib/shopFonts'
import { chatStickerSrc } from '@/lib/chatStickers'
import { ggArt } from '@/lib/ggAssets'
import type { ShopIdentity } from '@/features/shop/useShopData'

/* eslint-disable @next/next/no-img-element -- sticker art is a data: URI placeholder until the PNGs land */

export interface ShopArtItem {
  name: string
  icon: string
  imageUrl?: string | null
  category: string
  frameEffect?: string | null
  titleEffect?: string | null
  pinEffect?: string | null
  nameEffect?: string | null
  stickerId?: string | null
}

/**
 * The cosmetic itself at shelf size, drawn on the shopper: a frame goes round
 * their own avatar, a nick style and a font paint their own name. Guests get a
 * stand-in. `box` is the height of the well it sits in.
 */
export function ShopItemArt({ item, me, box }: { item: ShopArtItem; me: ShopIdentity | null; box: number }) {
  const nick = me?.name ?? 'Twój nick'

  switch (item.category) {
    case 'avatar_frame':
      if (item.imageUrl) break
      return (
        <UserAvatar
          avatarUrl={me?.avatarUrl ?? null}
          username={me?.username ?? 'Ty'}
          size={Math.round(box * 0.6)}
          frameEffect={item.frameEffect}
        />
      )
    case 'title':
      return (
        <span className="flex max-w-full items-center justify-center px-2">
          <TitleBadge name={item.name} icon={item.icon} effect={item.titleEffect} size={box >= 100 ? 'md' : 'sm'} />
        </span>
      )
    case 'name_style':
      return (
        <span className="flex max-w-full items-center justify-center px-2">
          <StyledName
            styleId={item.nameEffect}
            className="block max-w-full truncate font-display uppercase leading-tight"
            style={{ fontSize: Math.max(13, Math.round(box * 0.17)) }}
          >
            {nick}
          </StyledName>
        </span>
      )
    case 'font': {
      if (item.imageUrl) break
      const family = getFontFamily(item.name)
      return (
        <span className="flex max-w-full flex-col items-center gap-1 px-2 text-[var(--gg-ink)]">
          <span style={{ fontFamily: family, fontSize: Math.round(box * 0.36), lineHeight: 1 }}>Aa</span>
          <span className="block max-w-full truncate" style={{ fontFamily: family, fontSize: Math.max(12, Math.round(box * 0.12)) }}>
            {nick}
          </span>
        </span>
      )
    }
    case 'profile_theme': {
      if (item.imageUrl) break
      const side = Math.round(box * 0.8)
      return (
        <span className="block shadow-[3px_4px_0_var(--gg-shadow)]" style={{ width: side, height: side }}>
          <ThemePreviewMini name={item.name} />
        </span>
      )
    }
    case 'guess_pin': {
      if (item.imageUrl) break
      const w = Math.round(box * 0.3)
      const h = Math.round((w * 46) / 36)
      return (
        <span className="relative block" style={{ width: w, height: h }}>
          <GuessPinDecor effect={item.pinEffect} width={w} height={h} />
          <Image src={ggArt('pinYou')} alt="" width={w} height={h} className="relative block object-contain drop-shadow-[2px_3px_0_var(--gg-shadow)]" unoptimized />
        </span>
      )
    }
    case 'sticker': {
      const src = item.stickerId ? chatStickerSrc(item.stickerId) : null
      if (!src) break
      const side = Math.round(box * 0.78)
      return <img src={src} alt="" width={side} height={side} draggable={false} className="block select-none object-contain" />
    }
  }

  if (item.imageUrl) {
    const side = Math.round(box * 0.75)
    return <Image src={item.imageUrl} alt="" width={side} height={side} className="object-contain drop-shadow-[3px_4px_0_var(--gg-shadow)]" unoptimized />
  }
  return (
    <span aria-hidden className="leading-none drop-shadow-[3px_4px_0_var(--gg-shadow)]" style={{ fontSize: Math.round(box * 0.46) }}>
      {item.icon}
    </span>
  )
}
