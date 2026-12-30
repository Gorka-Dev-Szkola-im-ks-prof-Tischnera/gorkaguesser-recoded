/** The Polish plural: 1 sok, 2 soki, 5 soków. */
export const many = (n: number, one: string, few: string, lots: string) =>
  n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : lots

/** 1.5 as "×1,5", 2 as "×2". */
export const times = (n: number) => `×${String(Math.round(n * 100) / 100).replace('.', ',')}`

/** 754 seconds as "12:34", more than an hour as "1:02:05". */
export function clock(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds))
  const two = (n: number) => String(n).padStart(2, '0')
  const h = Math.floor(s / 3600)
  return h ? `${h}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`
}

/** The labels of the shop, for "ramka" (f), "motyw" (m) and "odblokowanie" (n). */
const RARITY: Record<string, Record<'m' | 'f' | 'n', string>> = {
  common: { m: 'Pospolity', f: 'Pospolita', n: 'Pospolite' },
  uncommon: { m: 'Niepospolity', f: 'Niepospolita', n: 'Niepospolite' },
  rare: { m: 'Rzadki', f: 'Rzadka', n: 'Rzadkie' },
  epic: { m: 'Epicki', f: 'Epicka', n: 'Epickie' },
  legendary: { m: 'Legendarny', f: 'Legendarna', n: 'Legendarne' },
  limited: { m: 'Limitowany', f: 'Limitowana', n: 'Limitowane' },
}
const KIND: Record<string, ['m' | 'f' | 'n', string]> = {
  avatar_frame: ['f', 'ramka avatara'],
  profile_theme: ['m', 'motyw profilu'],
  title: ['m', 'tag pod nickiem'],
  font: ['f', 'czcionka nicku'],
  guess_pin: ['f', 'pinezka na mapę'],
  name_style: ['m', 'styl nicku'],
  sticker: ['f', 'naklejka na czat'],
  boost: ['m', 'boost'],
  consumable: ['f', 'skrzynka'],
  unlock: ['n', 'odblokowanie'],
}

/** "Epicka · ramka avatara" */
export function whatItIs(category: string, rarity?: string): string {
  const [gender, noun] = KIND[category] ?? ['f', 'rzecz do ekwipunku']
  const rare = rarity && RARITY[rarity]?.[gender]
  return rare ? `${rare} · ${noun}` : noun[0].toUpperCase() + noun.slice(1)
}

/** "Rzadki traf" for what a chest gives, nothing for an ordinary one. */
export const luck = (rarity: string): string => (rarity === 'common' || !RARITY[rarity] ? '' : `${RARITY[rarity].m} traf`)
