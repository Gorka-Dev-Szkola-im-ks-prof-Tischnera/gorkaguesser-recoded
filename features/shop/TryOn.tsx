'use client'

import { useState, type CSSProperties } from 'react'
import Image from 'next/image'
import { UserAvatar } from '@/components/UserAvatar'
import TitleBadge from '@/components/TitleBadge'
import { GuessPinDecor } from '@/components/guessPins'
import { StyledName } from '@/components/names/StyledName'
import { getProfileTheme, themeInkVars } from '@/lib/profileThemes'
import { getFontFamily } from '@/lib/shopFonts'
import { chatStickerSrc } from '@/lib/chatStickers'
import { floorPlanImageSrc } from '@/lib/floorPlanMeta'
import { ggArt } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'
import { applyPieces, slotOf, type Look } from '@/features/shop/look'
import type { ShopIdentity } from '@/features/shop/useShopData'
import type { LookPiece } from '@/features/shop/types'

/* eslint-disable @next/next/no-img-element -- plan crop and sticker art at fixed sizes */

/*
 * The try-on: the player's own card (avatar, nick, tag) on their own theme,
 * with the previewed item, or a whole bundle, laid over what they wear. A pin
 * is shown on a slice of the real floor plan, a sticker in a chat bubble.
 * "Teraz" flips back to what they wear today, so the change is easy to see.
 *
 * Every moving part (frames, nick styles, tags, themes, pins) animates through
 * its own CSS classes, which the reduced-motion rules already still. Nothing
 * here runs a timer or a JS animation.
 */

/** Plan slice: a corridor on floor 2, in the plans' 2000 x 2000 space. */
const PLAN_FLOOR = 2
const PLAN_CENTER: [number, number] = [1199, 1045]
const PLAN_WINDOW: [number, number] = [520, 300]

function MiniPlan({ pinEffect }: { pinEffect: string | null | undefined }) {
  const src = floorPlanImageSrc('WF-1', PLAN_FLOOR)
  const [cx, cy] = PLAN_CENTER
  const [w, h] = PLAN_WINDOW
  const pinW = 30
  const pinH = 38
  return (
    <div className="gg-tryon__plan" style={{ aspectRatio: `${w} / ${h}` }} aria-hidden>
      {src && (
        <img
          src={src}
          alt=""
          draggable={false}
          className="gg-tryon__plan-img"
          style={{
            width: `${(2000 / w) * 100}%`,
            left: `${(-(cx - w / 2) / w) * 100}%`,
            top: `${(-(cy - h / 2) / h) * 100}%`,
          }}
        />
      )}
      <span className="absolute" style={{ left: `calc(50% - ${pinW / 2}px)`, top: `calc(50% - ${pinH}px)`, width: pinW, height: pinH }}>
        <GuessPinDecor effect={pinEffect} width={pinW} height={pinH} />
        <Image
          src={ggArt('pinYou')}
          alt=""
          width={pinW}
          height={pinH}
          className="relative block object-contain drop-shadow-[2px_3px_0_rgb(20_17_24_/_0.35)]"
          unoptimized
        />
      </span>
      <span className="gg-tryon__plan-tag">Piętro {PLAN_FLOOR}</span>
    </div>
  )
}

function ChatBubble({ name, nameEffect, fontFamily, stickerId }: {
  name: string
  nameEffect: string | null | undefined
  fontFamily: string | undefined
  stickerId: string | null | undefined
}) {
  const src = stickerId ? chatStickerSrc(stickerId) : null
  return (
    <div className="gg-tryon__chat" aria-hidden>
      <span className="gg-tryon__chat-name">
        <StyledName styleId={nameEffect} style={{ fontFamily }}>{name}</StyledName>
      </span>
      <span className="gg-tryon__bubble">
        {src ? <img src={src} alt="" width={76} height={76} draggable={false} className="block select-none" /> : <span className="font-ui text-sm">gg!</span>}
      </span>
    </div>
  )
}

export function TryOn({
  me,
  base,
  pieces,
  className,
  compact = false,
}: {
  me: ShopIdentity | null
  /** What the player wears today. */
  base: Look
  /** What to try on: one item, or every cosmetic of a bundle. Empty shows today's look. */
  pieces: readonly LookPiece[]
  className?: string
  compact?: boolean
}) {
  const [view, setView] = useState<'po' | 'teraz'>('po')
  const tryable = pieces.filter((p) => slotOf(p.category))
  const comparing = tryable.length > 0
  const look = comparing && view === 'po' ? applyPieces(base, tryable) : base

  const name = me?.name ?? 'Twój nick'
  const theme = look.theme ? getProfileTheme(look.theme.name) : null
  // Themes made before "Plan lekcji" are all dark surfaces with no `tone`;
  // treat them as dark so the nick and meta stay readable in light mode too.
  const ink = theme ? themeInkVars(theme.tone ? theme : { ...theme, tone: 'dark' }) : undefined
  const stageStyle: CSSProperties = {
    ...(theme && !theme.animatedBgClass ? theme.backgroundStyle : null),
    ...ink,
  }
  const cardStyle: CSSProperties | undefined = theme
    ? { backgroundColor: theme.cardBg, borderColor: theme.cardBorder }
    : undefined
  const fontFamily = getFontFamily(look.font?.name)
  const showPlan = tryable.some((p) => p.category === 'guess_pin')
  const showChat = tryable.some((p) => p.category === 'sticker')

  return (
    <figure className={cn('gg-tryon', compact && 'gg-tryon--compact', className)}>
      <div
        className={cn('gg-tryon__stage', !theme && 'gg-tryon__stage--plain', theme?.animatedBgClass)}
        style={stageStyle}
      >
        <div className="gg-tryon__content">
          <div className="gg-tryon__card" style={cardStyle}>
            {/* Frame decor draws on a box 1.5x the avatar (components/avatarFrames.tsx
                FrameDecor), so it hangs a quarter of the size past each edge. Keep
                that much clear of the nick, with or without a frame, so the card
                does not jump between Teraz and Z tym. */}
            <span className="flex-none" style={{ margin: (compact ? 60 : 76) * 0.18 }}>
              <UserAvatar
                avatarUrl={me?.avatarUrl ?? null}
                username={me?.username ?? 'Ty'}
                size={compact ? 60 : 76}
                frameEffect={look.frame?.frameEffect ?? null}
              />
            </span>
            <div className="min-w-0 flex-1">
              <StyledName
                styleId={look.nameStyle?.nameEffect}
                className="gg-tryon__nick"
                style={{ fontFamily }}
                title={name}
              >
                {name}
              </StyledName>
              <div className="mt-1.5 flex min-h-[24px] items-center">
                {look.title ? (
                  <TitleBadge name={look.title.name} icon={look.title.icon} effect={look.title.titleEffect} size="md" />
                ) : (
                  <span className="gg-tryon__empty">bez tagu</span>
                )}
              </div>
              {me && <span className="gg-tryon__lvl">Poziom {me.level}</span>}
            </div>
          </div>

          {(showPlan || showChat) && (
            <div className={cn('gg-tryon__extras', showPlan && showChat && 'gg-tryon__extras--two')}>
              {showPlan && <MiniPlan pinEffect={look.pin?.pinEffect} />}
              {showChat && (
                <ChatBubble name={name} nameEffect={look.nameStyle?.nameEffect} fontFamily={fontFamily} stickerId={look.sticker?.stickerId} />
              )}
            </div>
          )}
        </div>
      </div>

      <figcaption className="gg-tryon__bar">
        <span className="gg-shop-label">{comparing ? 'Przymierzalnia' : 'Twój wygląd'}</span>
        {comparing && (
          <span className="gg-tryon__switch" role="group" aria-label="Porównaj wygląd">
            <button type="button" aria-pressed={view === 'teraz'} onClick={() => setView('teraz')}>Teraz</button>
            <button type="button" aria-pressed={view === 'po'} onClick={() => setView('po')}>Z tym</button>
          </span>
        )}
      </figcaption>
    </figure>
  )
}
