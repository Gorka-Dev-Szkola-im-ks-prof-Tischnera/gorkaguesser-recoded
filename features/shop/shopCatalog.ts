import { money } from '@/components/redesign/Island'
import { isSellableCategory } from '@/lib/chatStickers'
import { EQUIPPABLE_CATEGORIES } from '@/lib/equipCategory'
import { plural } from '@/lib/mapCoverage'
import { SEASON_FONTS } from '@/lib/shopFonts'
import type { Price, ShopBundle, ShopData, ShopItem, UserStats } from './types'

/*
 * The rules of the shop: categories, rarity, prices, what can be done with a thing, sorting, and its words. Pure, no React.
 */

// ── Rarity ──────────────────────────────────────────────────────────────────

/** Low to high. */
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const
export type Rarity = (typeof RARITIES)[number]

export const RARITY_NAME: Record<Rarity, string> = {
  common: 'Pospolity', uncommon: 'Niepospolity', rare: 'Rzadki', epic: 'Epicki', legendary: 'Legendarny',
}

/** A stored rarity, folded onto the five tiers ('limited' became 'legendary'). It is also the class `r-<rarity>` with the colour behind a thing. */
export function rarityOf(item: { rarity: string }): Rarity {
  if (item.rarity === 'limited') return 'legendary'
  return (RARITIES as readonly string[]).includes(item.rarity) ? (item.rarity as Rarity) : 'common'
}

const rank = (item: { rarity: string }) => RARITIES.indexOf(rarityOf(item))

/** A bundle is as rare as the rarest thing in it. */
export const bundleRarity = (bundle: Pick<ShopBundle, 'items'>): Rarity =>
  bundle.items.reduce<Rarity>((top, item) => (rank(item) > RARITIES.indexOf(top) ? rarityOf(item) : top), 'common')

// ── Categories ──────────────────────────────────────────────────────────────

export interface Category {
  /** in the address: /shop?cat=ramki */
  id: string
  name: string
  /** ShopItem.category values; null = all of them */
  holds: readonly string[] | null
}

/** The bundles are not items, so they have a category of their own. */
export const BUNDLES = 'zestawy'

/** Chat stickers have no category before they can be sent (CHAT_STICKERS_LIVE). */
export const CATEGORIES: readonly Category[] = [
  { id: 'wszystko', name: 'Wszystko', holds: null },
  { id: 'ramki', name: 'Ramki', holds: ['avatar_frame'] },
  { id: 'tytuly', name: 'Tytuły', holds: ['title'] },
  { id: 'nicki', name: 'Nicki', holds: ['name_style'] },
  { id: 'czcionki', name: 'Czcionki', holds: ['font'] },
  { id: 'motywy', name: 'Motywy', holds: ['profile_theme'] },
  { id: 'pinezki', name: 'Pinezki', holds: ['guess_pin'] },
  { id: 'naklejki', name: 'Naklejki', holds: ['sticker'] },
  { id: 'skrzynki', name: 'Skrzynki i boosty', holds: ['consumable', 'boost', 'unlock'] },
  { id: BUNDLES, name: 'Zestawy', holds: [] },
].filter((c) => !c.holds?.length || c.holds.some(isSellableCategory))

/** `?cat=ramki`, `?category=avatar_frame` and the names of the old shop's tabs. */
export function categoryFrom(value: string | null | undefined): Category {
  const wanted = value === 'tagi' ? 'tytuly' : value
  return CATEGORIES.find((c) => c.id === wanted || (wanted && c.holds?.includes(wanted))) ?? CATEGORIES[0]
}

export const inCategory = (category: Category, item: Pick<ShopItem, 'category'>) => !category.holds || category.holds.includes(item.category)

/** One thing's kind, as the tape above its name says it. */
export function kindOf(item: { category: string; name: string }): string {
  switch (item.category) {
    case 'avatar_frame': return 'Ramka'
    case 'profile_theme': return 'Motyw profilu'
    case 'title': return 'Tytuł'
    case 'name_style': return 'Styl nicku'
    case 'font': return 'Czcionka nicku'
    case 'guess_pin': return 'Pinezka'
    case 'sticker': return 'Naklejka'
    case 'boost': return 'Boost'
    case 'unlock': return 'Odblokowanie'
    case 'consumable': return /skrzyn/i.test(item.name) ? 'Skrzynka' : 'Do użycia'
    default: return 'Przedmiot'
  }
}

/** A font without Polish letters borrows them from another face. */
export const lacksPolish = (item: Pick<ShopItem, 'category' | 'name'>) =>
  item.category === 'font' && SEASON_FONTS.some((f) => f.name === item.name && !f.polish)

// ── One thing ───────────────────────────────────────────────────────────────

export const priceOf = (item: Pick<ShopItem, 'onSale' | 'price' | 'salePercent'>): number =>
  item.onSale ? Math.round(item.price * (1 - item.salePercent / 100)) : item.price

/** The same as a price in both currencies. */
export const asPrice = (item: Pick<ShopItem, 'onSale' | 'price' | 'salePercent' | 'currency'>): Price =>
  item.currency === 'gems' ? { coins: 0, gems: priceOf(item) } : { coins: priceOf(item), gems: 0 }

/** Bought again and again: chests and boosts. */
export const isSupply = (item: Pick<ShopItem, 'itemType' | 'category'>) => item.itemType === 'consumable' || item.category === 'boost'

export const canWear = (item: { category: string }) => EQUIPPABLE_CATEGORIES.includes(item.category)

/** Of a season that is over. */
export const isPast = (item: Pick<ShopItem, 'season'>) => item.season?.gone === true

/** Which shelf it stands on: the season's, today's, the one that never changes, or none until it comes round again. */
export function shelfOf(item: Pick<ShopItem, 'season' | 'inRotation' | 'rotation' | 'isDailyFree'>, live: string | undefined): 'sezon' | 'dzis' | 'stala' | 'poza' {
  if (item.isDailyFree) return 'stala'
  if (!item.inRotation) return 'poza'
  return item.season && item.season.key === live ? 'sezon' : item.rotation === 'stala' ? 'stala' : 'dzis'
}

/** What the player still needs before the shop sells it to them. */
export interface Need {
  text: string
  met: boolean
}

export function needsOf(item: ShopItem, stats: UserStats): Need[] {
  const { requiredLevel: level, requiredGamesPlayed: games, requiredTotalScore: score, requiredDailyStreak: streak, requiredAccountAgeDays: age } = item
  return [
    level > 0 && { text: `Poziom ${level}`, met: stats.level >= level },
    games > 0 && { text: `${money(games)} ${plural(games, 'gra', 'gry', 'gier')}`, met: stats.gamesPlayed >= games },
    score > 0 && { text: `${money(score)} pkt`, met: stats.totalScore >= score },
    streak > 0 && { text: `Seria ${streak} ${days(streak)}`, met: stats.dailyStreak >= streak },
    age > 0 && { text: `Konto starsze niż ${age} ${days(age)}`, met: stats.accountAgeDays >= age },
  ].filter((need) => need !== false)
}

/** What the big button under a thing does, or why it does nothing. */
export type Deal =
  | { is: 'free' | 'buy' }
  /** the daily one, taken today */
  | { is: 'taken' }
  /** too little of these */
  | { is: 'short'; missing: Price }
  /** the player is not there yet, or has to own another thing first */
  | { is: 'locked'; needs: Need[] }
  | { is: 'later' }
  | { is: 'past' }
  /** owned: can be put on, is on, or simply lies in the backpack */
  | { is: 'wear' | 'worn' | 'kept' }

/** `purse` is null for a guest: they see every price, and learn at the button that it needs an account. */
export function dealOf(item: ShopItem, purse: Price | null, stats: UserStats, first: ShopItem | null): Deal {
  if (item.owned && !isSupply(item)) return { is: !canWear(item) ? 'kept' : item.isEquipped ? 'worn' : 'wear' }
  if (isPast(item)) return { is: 'past' }
  if (item.isDailyFree) return { is: item.dailyFreeClaimed ? 'taken' : 'free' }
  if (!item.inRotation) return { is: 'later' }
  if (!purse) return { is: 'buy' }
  if (first && !first.owned) return { is: 'locked', needs: [{ text: `Najpierw: ${first.name}`, met: false }] }
  if (item.isLocked) return { is: 'locked', needs: needsOf(item, stats) }
  const missing = missingFor(asPrice(item), purse)
  return missing ? { is: 'short', missing } : { is: 'buy' }
}

/** What the purse lacks, or null when it is enough. */
export function missingFor(price: Price, purse: Price): Price | null {
  const missing = { coins: Math.max(0, price.coins - purse.coins), gems: Math.max(0, price.gems - purse.gems) }
  return missing.coins || missing.gems ? missing : null
}

// ── Words ───────────────────────────────────────────────────────────────────

export const days = (n: number) => plural(n, 'dzień', 'dni', 'dni')
export const things = (n: number) => `${n} ${plural(n, 'przedmiot', 'przedmioty', 'przedmiotów')}`

/** What is missing: "120 monet i 5 gemów", only what is not zero. */
export const amount = ({ coins, gems }: Price) =>
  [coins > 0 && `${money(coins)} ${plural(coins, 'monety', 'monet', 'monet')}`, gems > 0 && `${money(gems)} ${plural(gems, 'gema', 'gemów', 'gemów')}`]
    .filter(Boolean)
    .join(' i ')

/** The same as what one pays: "1 moneta", "3 gemy". */
export const cost = ({ coins, gems }: Price) =>
  [coins > 0 && `${money(coins)} ${plural(coins, 'moneta', 'monety', 'monet')}`, gems > 0 && `${money(gems)} ${plural(gems, 'gem', 'gemy', 'gemów')}`]
    .filter(Boolean)
    .join(' i ')

/** "Wraca jutro", "Wraca za ok. 6 dni". A thing of the season that does not come round again before its end has had its last day. */
export function returnText(item: Pick<ShopItem, 'returnsInDays' | 'season'>): string {
  const n = item.returnsInDays
  if (n == null) return item.season ? 'Raczej nie wróci' : 'Wraca później'
  return n <= 1 ? 'Wraca jutro' : `Wraca za ok. ${n} ${days(n)}`
}

/** The same on a card, next to an hourglass and in half the width. */
export const returnShort = (item: Pick<ShopItem, 'returnsInDays' | 'season'>) =>
  item.returnsInDays != null && item.returnsInDays > 1 ? `Za ok. ${item.returnsInDays} ${days(item.returnsInDays)}` : returnText(item)

/** Whole days on the shelf after today, or null when it does not say. */
export function daysOnShelf(item: Pick<ShopItem, 'leavesAt' | 'rotation'>, resetAt: string): number | null {
  if (item.rotation !== 'dzis' || !item.leavesAt) return null
  const left = Date.parse(item.leavesAt) - Date.parse(resetAt)
  return Number.isFinite(left) ? Math.max(0, Math.round(left / 86_400_000)) : null
}

/** "5 stycznia": the shop's days are days in UTC. */
export const dayName = (at: string) => new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(at))

/** The black tape under the name: how long it can be bought, or where it came from. */
export function availability(item: ShopItem, data: Pick<ShopData, 'season' | 'resetAt'>): { text: string; tone: '' | 'sez' | 'old' } {
  if (item.season?.gone) {
    return { text: item.owned ? `Zdobyto w sezonie ${item.season.name}` : `Z sezonu ${item.season.name}. Nie wróci do sklepu`, tone: 'old' }
  }
  if (item.isDailyFree) return { text: 'Gratis, raz dziennie', tone: '' }
  if (!item.inRotation) return { text: returnText(item), tone: 'old' }
  const live = data.season
  if (item.season && live && item.season.key === live.key) {
    const left = live.daysLeft
    return { text: `Tylko w sezonie ${live.name}${left == null ? '' : left > 0 ? ` · jeszcze ${left} ${days(left)}` : ' · ostatni dzień'}`, tone: 'sez' }
  }
  if (item.rotation === 'stala') return { text: 'Stała oferta', tone: '' }
  if (item.isLimitedEdition && item.limitedUntil) return { text: `Tylko do ${dayName(item.limitedUntil)}`, tone: 'sez' }
  const left = daysOnShelf(item, data.resetAt)
  return { text: left == null ? 'Dziś w rotacji' : left === 0 ? 'Znika przy nowej rotacji' : `W rotacji jeszcze ${left} ${days(left)}`, tone: '' }
}

// ── Sorting and filtering ───────────────────────────────────────────────────

export type SortId = 'polecane' | 'najtansze' | 'najdrozsze' | 'najrzadsze' | 'nowe'

export const SORTS: readonly { id: SortId; name: string }[] = [
  { id: 'polecane', name: 'Polecane' },
  { id: 'najtansze', name: 'Najtańsze' },
  { id: 'najrzadsze', name: 'Najrzadsze' },
  { id: 'najdrozsze', name: 'Najdroższe' },
  { id: 'nowe', name: 'Nowe' },
]

export type OwnId = 'wszystkie' | 'do-kupienia' | 'moje' | 'zalozone' | 'zyczenia'

export const OWN_FILTERS: readonly { id: OwnId; name: string }[] = [
  { id: 'wszystkie', name: 'Wszystkie' },
  { id: 'do-kupienia', name: 'Do kupienia' },
  { id: 'moje', name: 'Posiadane' },
  { id: 'zalozone', name: 'Założone' },
  { id: 'zyczenia', name: 'Życzenia' },
]

export interface Filter {
  text: string
  own: OwnId
  /** null = all of them */
  rarity: Rarity | null
}

export const NO_FILTER: Filter = { text: '', own: 'wszystkie', rarity: null }

export const filtersOn = (f: Filter) => Number(f.text.trim() !== '') + Number(f.own !== 'wszystkie') + Number(f.rarity !== null)

const lower = (text: string) => text.toLocaleLowerCase('pl-PL')
/** Without the tails of Polish letters: "zlota" finds "Złota". */
const plain = (text: string) => lower(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('ł', 'l')

const says = (text: string, wanted: string) => plain(text).includes(plain(wanted.trim()))

export function matches(item: ShopItem, f: Filter, wishes: ReadonlySet<number>): boolean {
  if (f.rarity && rarityOf(item) !== f.rarity) return false
  if (f.own === 'do-kupienia' && ((item.owned && !isSupply(item)) || !item.inRotation)) return false
  if (f.own === 'moje' && !item.owned) return false
  if (f.own === 'zalozone' && !item.isEquipped) return false
  if (f.own === 'zyczenia' && !wishes.has(item.id)) return false
  return !f.text.trim() || says(item.name, f.text) || says(item.description, f.text) || says(kindOf(item), f.text)
}

export function bundleMatches(bundle: ShopBundle, f: Filter): boolean {
  if (f.rarity && bundleRarity(bundle) !== f.rarity) return false
  if (f.own === 'do-kupienia' && bundle.ownedAll) return false
  if (f.own === 'moje' && !bundle.ownedAll) return false
  if (f.own === 'zalozone' || f.own === 'zyczenia') return false
  return !f.text.trim() || says(bundle.name, f.text) || says(bundle.description, f.text) || bundle.items.some((i) => says(i.name, f.text))
}

/** Nothing left to do about it: it is owned, or today's present was taken. */
export const isDone = (item: ShopItem) => (item.isDailyFree ? item.dailyFreeClaimed : item.owned && !isSupply(item))

/**
 * Coins and gems are different money, so a price sort never mixes them: first what costs coins, then what costs gems.
 * `done` are the things that were done with when the page was opened, and "Polecane" puts them last: a card that has just been bought
 * stays where it is, under the finger.
 */
export function sortItems(items: readonly ShopItem[], sort: SortId, done: ReadonlySet<number>): ShopItem[] {
  const weight = (item: ShopItem) => (done.has(item.id) ? 3 : item.isDailyFree ? 0 : item.isLocked ? 2 : 1)
  const byName = (a: ShopItem, b: ShopItem) => a.name.localeCompare(b.name, 'pl')
  const byPrice = (dir: 1 | -1) => (a: ShopItem, b: ShopItem) =>
    Number(a.currency === 'gems') - Number(b.currency === 'gems') || (priceOf(a) - priceOf(b)) * dir || byName(a, b)
  const order: Record<SortId, (a: ShopItem, b: ShopItem) => number> = {
    polecane: (a, b) =>
      weight(a) - weight(b) || Number(b.isNew) - Number(a.isNew) || Number(b.onSale) - Number(a.onSale) || rank(b) - rank(a) || byName(a, b),
    najtansze: byPrice(1),
    najdrozsze: byPrice(-1),
    najrzadsze: (a, b) => rank(b) - rank(a) || byName(a, b),
    nowe: (a, b) => Number(b.isNew) - Number(a.isNew) || Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id,
  }
  return [...items].sort(order[sort])
}

/** Most bundles cost both: the one with fewer gems is the cheaper one. */
export function sortBundles(bundles: readonly ShopBundle[], sort: SortId): ShopBundle[] {
  const byPrice = (a: ShopBundle, b: ShopBundle) => a.price.gems - b.price.gems || a.price.coins - b.price.coins
  const order: Record<SortId, (a: ShopBundle, b: ShopBundle) => number> = {
    polecane: (a, b) => Number(a.ownedAll) - Number(b.ownedAll),
    najtansze: byPrice,
    najdrozsze: (a, b) => byPrice(b, a),
    najrzadsze: (a, b) => RARITIES.indexOf(bundleRarity(b)) - RARITIES.indexOf(bundleRarity(a)),
    nowe: () => 0,
  }
  return [...bundles].sort(order[sort])
}
