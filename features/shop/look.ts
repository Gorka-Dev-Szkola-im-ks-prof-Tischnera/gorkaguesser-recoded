import type { LookPiece, ShopItem, Wardrobe } from '@/features/shop/types'

/*
 * A "look" is what the player wears, one piece per slot. The try-on starts
 * from the equipped look and lays the previewed item (or a whole bundle) over
 * it, so the preview always shows the player's own avatar, nick, tag and theme
 * with exactly one thing changed.
 */

export interface Look {
  frame: LookPiece | null
  theme: LookPiece | null
  title: LookPiece | null
  font: LookPiece | null
  pin: LookPiece | null
  nameStyle: LookPiece | null
  /** Not worn, but the try-on shows a sticker in a chat bubble. */
  sticker: LookPiece | null
}

export type LookSlot = keyof Look

const SLOT_OF: Readonly<Record<string, LookSlot>> = {
  avatar_frame: 'frame',
  profile_theme: 'theme',
  title: 'title',
  font: 'font',
  guess_pin: 'pin',
  name_style: 'nameStyle',
  sticker: 'sticker',
}

/** The look slot a category fills, or null for boosts, chests and unlocks. */
export function slotOf(category: string): LookSlot | null {
  return SLOT_OF[category] ?? null
}

/** True when the try-on can show this item on the player. */
export function canTryOn(category: string): boolean {
  return slotOf(category) !== null
}

export const EMPTY_LOOK: Look = {
  frame: null, theme: null, title: null, font: null, pin: null, nameStyle: null, sticker: null,
}

export function toPiece(item: Pick<ShopItem, 'category' | 'name' | 'icon'> & Partial<LookPiece>): LookPiece {
  return {
    id: item.id,
    category: item.category,
    name: item.name,
    icon: item.icon,
    frameEffect: item.frameEffect ?? null,
    titleEffect: item.titleEffect ?? null,
    pinEffect: item.pinEffect ?? null,
    nameEffect: item.nameEffect ?? null,
    stickerId: item.stickerId ?? null,
  }
}

/** The equipped look, resolved from the wardrobe's own item rows. */
export function lookFromWardrobe(wardrobe: Wardrobe | null): Look {
  if (!wardrobe) return EMPTY_LOOK
  const byId = new Map(wardrobe.inventory.map((e) => [e.itemId, e.item]))
  const piece = (id: number | null): LookPiece | null => {
    if (id == null) return null
    const item = byId.get(id)
    return item ? toPiece(item) : null
  }
  const e = wardrobe.equipped
  return {
    frame: piece(e.avatar_frame),
    theme: piece(e.profile_theme),
    title: piece(e.title),
    font: piece(e.font),
    pin: piece(e.guess_pin),
    nameStyle: piece(e.name_style),
    sticker: null,
  }
}

/** The base look with each piece laid over its slot. */
export function applyPieces(base: Look, pieces: readonly LookPiece[]): Look {
  const out: Look = { ...base }
  for (const p of pieces) {
    const slot = slotOf(p.category)
    if (slot) out[slot] = p
  }
  return out
}
