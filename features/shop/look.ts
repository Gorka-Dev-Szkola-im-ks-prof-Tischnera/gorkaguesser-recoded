import { NO_COSMETICS, type PlayerCosmetics } from '@/lib/playerCosmetics'

/*
 * What the fitting room shows: the player as they are, with one more thing on, or with everything from a bundle.
 */

/** What putting something on needs to know about it: a shop, a bundle or a backpack item fits. */
export interface Wearable {
  category: string
  name: string
  icon: string
  frameEffect?: string | null
  titleEffect?: string | null
  pinEffect?: string | null
  nameEffect?: string | null
}

/** `look` with this on, in the place of what was there. A thing that is not worn changes nothing. */
export function withOn(look: PlayerCosmetics, item: Wearable): PlayerCosmetics {
  switch (item.category) {
    case 'avatar_frame': return { ...look, frameEffect: item.frameEffect ?? null }
    case 'profile_theme': return { ...look, themeName: item.name }
    case 'title': return { ...look, title: { name: item.name, icon: item.icon, effect: item.titleEffect ?? null } }
    case 'name_style': return { ...look, nameEffect: item.nameEffect ?? null }
    case 'font': return { ...look, fontName: item.name }
    case 'guess_pin': return { ...look, pinEffect: item.pinEffect ?? null }
    default: return look
  }
}

const FIELD: Readonly<Record<string, keyof PlayerCosmetics>> = {
  avatar_frame: 'frameEffect', profile_theme: 'themeName', title: 'title', name_style: 'nameEffect', font: 'fontName', guess_pin: 'pinEffect',
}

/** `look` with nothing in the place where this category goes. */
export const withOff = (look: PlayerCosmetics, category: string): PlayerCosmetics => {
  const field = FIELD[category]
  return field ? { ...look, [field]: NO_COSMETICS[field] } : look
}

/** Seen on the player's profile, in the ranking, in a lobby and in the chat. A pin and a sticker have their own places. */
export const isSeenOnPlayer = (category: string) => category in FIELD && category !== 'guess_pin'
