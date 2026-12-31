import { rewardWords } from '@/components/redesign/app/reward'
import { CHAT_STICKERS_LIVE } from '@/lib/chatStickers'
import { plural } from '@/lib/mapCoverage'
import { SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import type { PassReward } from './types'

const KIND: Record<string, string> = {
  avatar_frame: 'Ramka awatara', profile_theme: 'Motyw profilu', name_style: 'Styl nicku', title: 'Tytuł', font: 'Font profilu',
  guess_pin: 'Pinezka', sticker: 'Naklejka', boost: 'Boost', consumable: 'Skrzynka', unlock: 'Dodatek do profilu',
}

/** What sort of thing it is: "Ramka awatara", "Boost", "Skrzynka". */
export const kindOf = (r: PassReward) => (r.type === 'coins' ? 'Monety' : r.type === 'gems' ? 'Gemy' : (r.item && KIND[r.item.category]) ?? 'Przedmiot')

/** Coins and gems by their number, a thing by its own name: the row of the track says "Font Cinzel" for the font "Cinzel". */
export const nameOf = (r: PassReward) => (r.type === 'item' ? r.item?.name ?? r.name : rewardWords({ [r.type]: r.value }))

/** Where it goes once it is taken. */
export function goesTo(r: PassReward): string {
  if (r.type !== 'item') return 'Wpada od razu do Twojego portfela.'
  if (r.item?.category === 'sticker') return CHAT_STICKERS_LIVE ? 'Od razu do wysłania na czacie.' : 'Wysyłanie na czacie ruszy wkrótce.'
  return 'Trafia do Twojego plecaka.'
}

/** The two posts of the track that have a name. */
export const postOf = (level: number) => (level === SEASON_TRACK_LENGTH ? 'Finał sezonu' : level === SEASON_TRACK_LENGTH / 2 ? 'Półmetek sezonu' : null)

const DAY = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Warsaw' })

/** "1 wrz 2026" on the clock in Warsaw. */
export const dayOf = (iso: string) => DAY.format(new Date(iso))
/** The last day of something that ends at `iso`: a season ends the moment the next day starts. */
export const lastDayOf = (iso: string) => DAY.format(new Date(new Date(iso).getTime() - 1))

/** "Zostały 3 dni", "Zostało 12 dni", "Ostatni dzień sezonu". */
export function daysLeftText(days: number | null): string | null {
  if (days === null) return null
  if (days <= 0) return 'Sezon dobiega końca'
  if (days === 1) return 'Ostatni dzień sezonu'
  return `${plural(days, 'Został', 'Zostały', 'Zostało')} ${days} dni`
}
