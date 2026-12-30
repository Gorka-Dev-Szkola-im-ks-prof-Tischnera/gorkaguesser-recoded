import { kindOf } from '@/features/shop/shopCatalog'
import { LEGACY_TITLE_EFFECTS, TAG_STYLES } from '@/components/tags/tagStyles'
import type { PanelCosmetic } from './load/cosmetics'
import { day } from './when'

/** Words and rules of the shop's things, as the panel says them. */

/** ShopItem.category, named as in the shop. */
const kind = (id: string, name = '') => ({ id, name: kindOf({ category: id, name }) })
export const CATEGORIES = [
  kind('avatar_frame'), kind('title'), kind('name_style'), kind('font'), kind('profile_theme'), kind('guess_pin'), kind('sticker'),
  kind('consumable', 'skrzynka'), kind('boost'), kind('unlock'), { id: 'features', name: 'Funkcja' }, { id: 'cosmetic', name: 'Inny kosmetyk' },
]

/** What these look like is an effect in the code, and this form cannot name one: they come from the seeds. */
export const FROM_CODE = ['name_style', 'guess_pin', 'sticker']

export const ITEM_TYPES = [
  { id: 'cosmetic', name: 'Kosmetyk, ma się go raz' },
  { id: 'consumable', name: 'Do zużycia, kupuje się wiele razy' },
  { id: 'unlock', name: 'Odblokowanie' },
]

const OLD_EFFECT: Record<(typeof LEGACY_TITLE_EFFECTS)[number], string> = { glow: 'Świecący', shiny: 'Lśniący', rainbow: 'Tęczowy', particles: 'Cząsteczki' }
export const EFFECTS = [...LEGACY_TITLE_EFFECTS.map((id) => ({ id: id as string, name: OLD_EFFECT[id] })), ...TAG_STYLES.map((s) => ({ id: s.id as string, name: s.label }))]

export interface Availability {
  name: string
  tone: '' | 'ok' | 'bad' | 'w2'
  /** a second, quieter line */
  note?: string
  /** Not for sale whatever the switch says. */
  closed?: true
}

/** When one can buy it. The order is the shop's own: lib/shopPricing.ts isItemAvailable. */
export function availability(item: PanelCosmetic, now: string): Availability {
  if (item.season?.gone && !item.keepAfterSeason) return { name: `Zamknięty: ${item.season.name}`, tone: 'bad', closed: true }
  if (item.isDailyFree) return { name: 'Raz dziennie za darmo', tone: 'ok' }
  if (item.isLimitedEdition) {
    if (!item.limitedUntil) return { name: 'Edycja limitowana', tone: 'w2' }
    // lib/clans.ts gives the rewards of a class an end that was never.
    if (Date.parse(item.limitedUntil) === 0) return { name: 'Nagroda klasy', tone: '', closed: true }
    return item.limitedUntil > now ? { name: `Do ${day(item.limitedUntil, now)}`, tone: 'w2', note: 'edycja limitowana' } : { name: 'Po terminie', tone: 'bad', note: `do ${day(item.limitedUntil, now)}`, closed: true }
  }
  if (item.isPermanent) return { name: 'Stała oferta', tone: 'ok' }
  const note = item.onShelf ? 'dziś na półce' : undefined
  if (item.season && !item.keepAfterSeason) return { name: `Sezon: ${item.season.name}`, tone: 'w2', note }
  return { name: 'Rotacja', tone: '', note: item.season ? `z sezonu ${item.season.name}, zostaje` : note }
}
