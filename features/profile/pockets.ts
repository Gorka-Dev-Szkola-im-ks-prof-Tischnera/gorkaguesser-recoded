import type { PlayerCosmetics } from '@/lib/playerCosmetics'
import type { OwnProfileAnswer, ProfileItem, WornItems } from '@/lib/profileSocialTypes'

/** One of the six things a player wears: which kind of item goes in, and where the profile says what is in it. */
export interface Pocket {
  /** ShopItem.category */
  category: string
  worn: keyof WornItems
  name: string
  /** the name of what lies in it */
  many: string
  /** what putting `item` on does to the look everybody else sees */
  look: (item: ProfileItem | null) => Partial<PlayerCosmetics>
}

export const POCKETS: readonly Pocket[] = [
  { category: 'avatar_frame', worn: 'equippedFrame', name: 'Ramka', many: 'Ramki', look: (it) => ({ frameEffect: it?.frameEffect ?? null }) },
  { category: 'title', worn: 'equippedTitle', name: 'Tytuł', many: 'Tytuły', look: (it) => ({ title: it && { name: it.name, icon: it.icon, effect: it.titleEffect } }) },
  { category: 'name_style', worn: 'equippedNameStyle', name: 'Nick', many: 'Style nicku', look: (it) => ({ nameEffect: it?.nameEffect ?? null }) },
  { category: 'font', worn: 'equippedFont', name: 'Czcionka', many: 'Czcionki', look: (it) => ({ fontName: it?.name ?? null }) },
  { category: 'profile_theme', worn: 'equippedTheme', name: 'Motyw', many: 'Motywy', look: (it) => ({ themeName: it?.name ?? null }) },
  { category: 'guess_pin', worn: 'equippedPin', name: 'Pinezka', many: 'Pinezki', look: (it) => ({ pinEffect: it?.pinEffect ?? null }) },
]

/** Read out loud: "Ramka: Energetyczna Ramka", and just "Pinezka Kredowa" where the name says it by itself. */
export const holds = (pocket: Pocket, item: ProfileItem | null) => (item?.name.startsWith(pocket.name) ? item.name : `${pocket.name}: ${item?.name ?? 'nic'}`)

/** The profile with `item` in the pocket, or with the pocket empty. */
export function dress(me: OwnProfileAnswer, pocket: Pocket, item: ProfileItem | null): OwnProfileAnswer {
  return {
    ...me,
    [pocket.worn]: item,
    cosmetics: { ...me.cosmetics, ...pocket.look(item) },
    inventory: me.inventory.map((row) => (row.item.category === pocket.category ? { ...row, isEquipped: row.itemId === item?.id } : row)),
  }
}

/** Where a thing comes from, when its season is over: "Zdobyto · Lato 2026" for the one who has it, "Niedostępne" for the rest. */
export const seasonNote = (item: Pick<ProfileItem, 'season'>, mine: boolean) => {
  if (!item.season?.gone) return null
  return mine ? `Zdobyto · ${item.season.name}` : 'Niedostępne'
}
