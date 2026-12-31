'use client'

/* eslint-disable @next/next/no-img-element -- small art at fixed sizes, some of it data: URIs, dozens of them in one list */

import type { CSSProperties } from 'react'
import { GuessPinDecor } from '@/components/guessPins'
import { StyledName } from '@/components/names/StyledName'
import { ThemeSwatch } from '@/components/redesign/ProfileCover'
import TitleBadge from '@/components/TitleBadge'
import { UserAvatar } from '@/components/UserAvatar'
import { chatStickerSrc } from '@/lib/chatStickers'
import { getFontFamily } from '@/lib/shopFonts'

/**
 * The thing itself, drawn wherever an item is shown: a frame round a portrait, a title as its tag, a nick style and a font on a nick,
 * a theme as its cover. The same drawing on the shelf, in the backpack, on the pass and in a present.
 *
 *   <ThingArt item me />           at the size of the boards, for a well that has its own (`.art`, `.well`, `.peek`, `.sv`: pages.css scales it)
 *   <ItemArt item size={64} me />  in a square of dotted paper; the colour behind it is the rarity when something above has `r-<rarity>`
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

/** Whose avatar and nick it is drawn on: `usePlayer()` fits. A stand-in when left out. */
export interface ItemArtMe {
  username: string
  displayName?: string | null
  avatarUrl?: string | null
}

/** Rows made for the old look point at pictures that are gone. What they are is known from the picture or the name. */
const THINGS: readonly [RegExp, string][] = [
  [/chest-wood|drewnian/i, 'a-chw'],
  [/chest-silver|srebrna skrzyn/i, 'a-chs'],
  [/chest-gold|złota skrzyn/i, 'a-chg'],
  [/potion-coins|coins? boost/i, 'a-pco'],
  [/boost-orb|boost-potion|xp boost/i, 'a-pxp'],
]

function thingClass(item: ItemArtItem): string | null {
  if (item.category !== 'consumable' && item.category !== 'boost') return null
  return THINGS.find(([known]) => known.test(item.imageUrl ?? '') || known.test(item.name))?.[1] ?? null
}

/** A sample of a nick: ten letters are enough to see what a style does to it. */
const sample = (me?: ItemArtMe | null) => {
  const nick = Array.from(me?.displayName || me?.username || 'Twój nick')
  return nick.length > 11 ? `${nick.slice(0, 10).join('')}…` : nick.join('')
}

/** The player's pin as big as on the map (features/game/FloorPlanMap.tsx), its tip at the middle of the bottom edge. */
const PIN = { w: 40, h: 38 }

export function ThingArt({ item, me }: { item: ItemArtItem; me?: ItemArtMe | null }) {
  const thing = thingClass(item)
  if (thing) return <span className={`ic thing ${thing}`} />

  const face = (frame?: string | null) => (
    <span className="fav"><UserAvatar avatarUrl={me?.avatarUrl} username={me?.username ?? item.name} size={62} frameEffect={frame} /></span>
  )

  switch (item.category) {
    case 'title':
      return <span className="slip"><TitleBadge name={item.name} icon={item.icon} effect={item.titleEffect} size="md" /></span>
    case 'name_style':
      return <span className="plate"><StyledName styleId={item.nameEffect} className="nk">{sample(me)}</StyledName></span>
    case 'unlock':
      return (
        <span className="wp4-unl">
          {/awatar|avatar/i.test(item.name) ? face() : <ThemeSwatch theme={/anim/i.test(item.name) ? 'Kosmos Motyw' : ''} />}
          <i className="ic a-key" />
        </span>
      )
    case 'sticker': {
      const src = item.stickerId ? chatStickerSrc(item.stickerId) : null
      if (src) return <img className="stl wp4-img" src={src} alt="" width={86} height={86} draggable={false} />
      break
    }
  }

  if (item.imageUrl) return <img className="wp4-img" src={item.imageUrl} alt="" width={86} height={86} loading="lazy" draggable={false} />

  switch (item.category) {
    case 'avatar_frame':
      return face(item.frameEffect)
    case 'font':
      return <span className="fa" style={{ fontFamily: getFontFamily(item.name) }}><b>Aa</b><span>{sample(me)}</span></span>
    case 'profile_theme':
      return <ThemeSwatch theme={item.name} />
    case 'guess_pin':
      return (
        <span className="pinw">
          <span className="wp4-pin">
            <GuessPinDecor effect={item.pinEffect} width={PIN.w} height={PIN.h} />
            <span className="ic ic-pin mpin" style={{ left: PIN.w / 2, top: PIN.h }} />
          </span>
        </span>
      )
    case 'consumable':
      return <span className="ic thing a-gift" />
    default:
      return <span className="wp4-emo">{item.icon}</span>
  }
}

/** The art is drawn for a field about this high. */
const NATURAL = 108
/** The longest title tag (TITLE_MAX_CHARS letters) with its slip of paper. */
const TAG_WIDTH = 170

export function ItemArt({
  item,
  size = 84,
  className = '',
  wide = size >= 64,
  me,
}: {
  item: ItemArtItem
  size?: number
  className?: string
  /** A title may stretch the field to the width of its container. False in a dense row. */
  wide?: boolean
  me?: ItemArtMe | null
}) {
  const stretch = wide && item.category === 'title'
  const zoom = item.category === 'title' && !stretch ? size / TAG_WIDTH : size / NATURAL
  return (
    <span aria-hidden className={`wp4-well ${className}`} style={{ width: stretch ? '100%' : size, height: size }}>
      <span className="wp4-fit" style={{ zoom } as CSSProperties}><ThingArt item={item} me={me} /></span>
    </span>
  )
}
