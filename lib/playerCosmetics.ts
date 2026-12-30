/*
 * What a player is wearing, as every surface that shows a player needs it:
 * the frame on the avatar, the tag under the name, the name's style and font,
 * the guess pin and the profile theme.
 *
 * Plain types and helpers, no Prisma and no React, so client components,
 * API routes and the socket server can all import it. The loader is
 * lib/cosmetics.ts (server only); the drawing is components/player/*.
 */

/** The equipped title, drawn by components/TitleBadge.tsx. */
export interface PlayerTitle {
  /** ShopItem.name: the text of the tag. */
  name: string
  icon: string | null
  /** ShopItem.titleEffect: a legacy effect or a components/tags style id. */
  effect: string | null
}

export interface PlayerCosmetics {
  /** ShopItem.frameEffect of the equipped frame (components/avatarFrames.tsx). */
  frameEffect: string | null
  title: PlayerTitle | null
  /** ShopItem.nameEffect of the equipped nickname style (lib/nameStyles.ts). */
  nameEffect: string | null
  /** ShopItem.name of the equipped font (a key of FONT_FAMILIES in lib/shopFonts.ts). */
  fontName: string | null
  /** ShopItem.pinEffect of the equipped guess pin (components/pins/catalog.ts). */
  pinEffect: string | null
  /** ShopItem.name of the equipped profile theme (a key of PROFILE_COVERS in lib/redesign/profileCovers.ts). */
  themeName: string | null
}

export const NO_COSMETICS: PlayerCosmetics = Object.freeze({
  frameEffect: null,
  title: null,
  nameEffect: null,
  fontName: null,
  pinEffect: null,
  themeName: null,
}) as PlayerCosmetics

/**
 * A player as a list draws them: who they are plus what they wear. The shape
 * `PlayerName` and `PlayerTag` take, and what loadPlayerCards() returns.
 */
export interface PlayerCard {
  id: number
  username: string
  /** Falls back to the username when the account has none. */
  displayName: string
  avatarUrl: string | null
  level: number
  cosmetics: PlayerCosmetics
}

/** The fields of a PlayerCard a chip needs; everything but the username may be missing. */
export interface PlayerChipData {
  username: string
  displayName?: string | null
  avatarUrl?: string | null
  cosmetics?: Partial<PlayerCosmetics> | null
}

/**
 * The flat cosmetic fields a versus seat carries (lib/socket/types.ts
 * PlayerState, lib/versusTypes.ts VersusPlayer), folded back into the shape a
 * chip takes. Bots carry a premise sentence in `title`; it is not a tag, so
 * pass `isBot` and it is dropped.
 */
export function cosmeticsFromSeat(seat: {
  frameEffect?: string | null
  title?: string | null
  titleIcon?: string | null
  titleEffect?: string | null
  nameEffect?: string | null
  fontName?: string | null
  pinEffect?: string | null
  isBot?: boolean
}): PlayerCosmetics {
  return {
    frameEffect: seat.frameEffect ?? null,
    title: seat.title && !seat.isBot
      ? { name: seat.title, icon: seat.titleIcon ?? null, effect: seat.titleEffect ?? null }
      : null,
    nameEffect: seat.nameEffect ?? null,
    fontName: seat.fontName ?? null,
    pinEffect: seat.pinEffect ?? null,
    themeName: null,
  }
}

/** The flat seat fields for a PlayerCosmetics, the inverse of cosmeticsFromSeat. */
export function seatCosmetics(c: PlayerCosmetics | null | undefined) {
  return {
    frameEffect: c?.frameEffect ?? null,
    title: c?.title?.name ?? null,
    titleIcon: c?.title?.icon ?? null,
    titleEffect: c?.title?.effect ?? null,
    nameEffect: c?.nameEffect ?? null,
    fontName: c?.fontName ?? null,
    pinEffect: c?.pinEffect ?? null,
  }
}

/**
 * Copy a seat's flat cosmetic fields onto a payload row (round results,
 * final results, a chat line), every one null-defaulted.
 */
export function seatLook(seat: {
  frameEffect?: string | null
  title?: string | null
  titleIcon?: string | null
  titleEffect?: string | null
  nameEffect?: string | null
  fontName?: string | null
  pinEffect?: string | null
}) {
  return {
    frameEffect: seat.frameEffect ?? null,
    title: seat.title ?? null,
    titleIcon: seat.titleIcon ?? null,
    titleEffect: seat.titleEffect ?? null,
    nameEffect: seat.nameEffect ?? null,
    fontName: seat.fontName ?? null,
    pinEffect: seat.pinEffect ?? null,
  }
}
