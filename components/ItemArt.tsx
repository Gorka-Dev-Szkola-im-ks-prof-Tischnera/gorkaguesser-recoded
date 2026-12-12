'use client'

import Image from 'next/image'
import { getFontFamily } from '@/lib/shopFonts'
import { ggArt } from '@/lib/ggAssets'
import { UserAvatar } from '@/components/UserAvatar'
import TitleBadge from '@/components/TitleBadge'
import { GuessPinDecor } from '@/components/guessPins'
import { ThemePreviewMini } from '@/components/ThemePreviewCard'
import { StyledName } from '@/components/names/StyledName'
import { chatStickerSrc } from '@/lib/chatStickers'

/**
 * The real cosmetic, drawn wherever an item is shown.
 *
 * A frame is drawn as a ring around a portrait, a title as its badge, a font as
 * its own letterforms, a theme as its swatch — the same preview the shop shelf
 * gives, so an item looks identical in the catalogue, the backpack, a wishlist
 * and a gift box. `icon` is a placeholder emoji on most rows and is only ever
 * the last-resort fallback.
 *
 * Lives in `components/` rather than `features/profile/` because the wishlist,
 * the shop's gift flow and the public profile all need it now.
 */

/** The fields the art needs. Every item payload in the app is a superset. */
export interface ItemArtItem {
  name: string
  icon: string
  imageUrl?: string | null
  category: string
  frameEffect?: string | null
  titleEffect?: string | null
  pinEffect?: string | null
  /** Category 'name_style': a lib/nameStyles.ts id. */
  nameEffect?: string | null
  /** Category 'sticker': a lib/chatStickers.ts id. */
  stickerId?: string | null
}

/* The design's die-cut inventory card. */
export const ITEM_CARD =
  'flex flex-col items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-3.5 text-center shadow-[3px_4px_0_var(--gg-shadow)]'

/* The art well from the shop card, reused so an owned cosmetic looks in the
   backpack exactly like it looked on the shelf — a real preview, never the
   raw emoji, which is now only the last-resort fallback. */
const ART_WELL =
  'gg-graph flex flex-none items-center justify-center border-[3px] border-[var(--gg-edge)] shadow-[3px_4px_0_var(--gg-shadow)]'

/**
 * Below this the well is too narrow for a title's text badge, so a compact
 * well falls back to the title's own icon instead of a squashed, unreadable
 * chip. Everything else scales fine at any size.
 */
const WIDE_ENOUGH_FOR_A_TITLE = 64

export function ItemArt({
  item,
  size = 84,
  className = '',
  wide = size >= WIDE_ENOUGH_FOR_A_TITLE,
}: {
  item: ItemArtItem
  size?: number
  className?: string
  /**
   * The well may stretch to its container's width. True by default at usable
   * sizes; pass false in a dense row where a full-width well would blow the
   * layout out.
   */
  wide?: boolean
}) {
  const box: React.CSSProperties = { width: size, height: size }
  const well = `${ART_WELL} ${className}`.trim()

  if (item.category === 'avatar_frame' && !item.imageUrl) {
    return (
      <span className={well} style={box}>
        <UserAvatar username="A" size={Math.round(size * 0.6)} frameEffect={item.frameEffect} />
      </span>
    )
  }

  if (item.category === 'title' && wide) {
    return (
      <span className={`${well} w-full overflow-hidden px-2`} style={{ height: size }}>
        <TitleBadge name={item.name} icon={item.icon} effect={item.titleEffect} size={size >= 72 ? 'md' : 'sm'} />
      </span>
    )
  }

  if (item.category === 'font' && !item.imageUrl) {
    return (
      <span className={well} style={box}>
        <span
          style={{
            fontFamily: getFontFamily(item.name),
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

  /* A nickname style paints a sample nick; a sticker is its own die-cut art. */
  if (item.category === 'name_style' && item.nameEffect) {
    return (
      <span className={`${well} overflow-hidden px-1`} style={box}>
        <StyledName
          styleId={item.nameEffect}
          className="font-display uppercase leading-none"
          style={{ fontSize: Math.max(11, Math.round(size * 0.26)) }}
        >
          Nick
        </StyledName>
      </span>
    )
  }

  const stickerSrc = item.category === 'sticker' && item.stickerId ? chatStickerSrc(item.stickerId) : null
  if (stickerSrc) {
    return (
      <span className={well} style={box}>
        {/* eslint-disable-next-line @next/next/no-img-element -- data: URI placeholder art */}
        <img
          src={stickerSrc}
          alt=""
          aria-hidden
          draggable={false}
          width={Math.round(size * 0.78)}
          height={Math.round(size * 0.78)}
          className="select-none object-contain"
        />
      </span>
    )
  }

  if (item.category === 'guess_pin' && !item.imageUrl) {
    /* The pin standing on its own effect, which is the only honest preview: a
       guess pin is the pair, not the cut-out. Sized so the effect's box
       (2.6× the pin's width) still fits inside the well, with `overflow-hidden`
       as the backstop for a caller that asks for a very small one. */
    const w = Math.round(size * 0.34)
    const h = Math.round((w * 46) / 36)
    return (
      <span className={`${well} overflow-hidden`} style={box}>
        <span className="relative block" style={{ width: w, height: h }}>
          <GuessPinDecor effect={item.pinEffect} width={w} height={h} />
          <Image
            src={ggArt('pinYou')}
            alt=""
            aria-hidden
            width={w}
            height={h}
            className="relative block object-contain drop-shadow-[2px_3px_0_var(--gg-shadow)]"
            unoptimized
          />
        </span>
      </span>
    )
  }

  if (item.category === 'profile_theme' && !item.imageUrl) {
    return (
      <span className={`flex flex-none shadow-[3px_4px_0_var(--gg-shadow)] ${className}`.trim()} style={box}>
        <ThemePreviewMini name={item.name} />
      </span>
    )
  }

  if (item.imageUrl) {
    return (
      <span className={well} style={box}>
        <Image
          src={item.imageUrl}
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
    <span className={well} style={box}>
      <span aria-hidden className="leading-none" style={{ fontSize: Math.round(size * 0.5) }}>
        {item.icon}
      </span>
    </span>
  )
}
