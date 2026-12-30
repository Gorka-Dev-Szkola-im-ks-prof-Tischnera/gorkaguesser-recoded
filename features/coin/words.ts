import { missingFor } from '@/features/shop/shopCatalog'
import { COIN_PRICE, type CoinOffer, type CoinPickup, type CoinSource, type MyCoinOrder } from '@/lib/apiTypes'
import { plural } from '@/lib/mapCoverage'

/** When somebody is easiest to catch at school: the button, and the same in a sentence. */
export const PICKUPS: Record<CoinPickup, { name: string; when: string }> = {
  long_break: { name: 'Długa przerwa', when: 'na długiej przerwie' },
  before: { name: 'Przed lekcjami', when: 'przed lekcjami' },
  after: { name: 'Po lekcjach', when: 'po lekcjach' },
  any: { name: 'Obojętnie', when: 'w szkole' },
}

/** What the player still has to earn, or null when they have it all. Only what came from playing counts (`offer.mine`). */
export const stillNeeds = (offer: CoinOffer) => missingFor(COIN_PRICE, offer.mine ?? { coins: 0, gems: 0 })

export const leftWord = (n: number) => plural(n, 'została', 'zostały', 'zostało')

/** A prize comes without a word about where to find its owner. */
export const isReachable = (order: MyCoinOrder) => order.discord !== '' || order.instagram !== ''

/** How it came to the player: the big word, the same for a screen reader, and the first stop of the way. */
const PRESENT = { word: 'DLA CIEBIE!', said: 'Moneta dla Ciebie' }
const WON = { word: 'WYGRANA!', said: 'Moneta wygrana', stop: 'Wygrana' }
export const CAME: Record<CoinSource, { word: string; said: string; stop: string }> = {
  shop: { word: 'ZAMÓWIONA!', said: 'Moneta zamówiona', stop: 'Zamówiona' },
  ranking: WON,
  contest: WON,
  help: { ...PRESENT, stop: 'Za pomoc przy grze' },
  other: { ...PRESENT, stop: 'Prezent od nas' },
}

const date = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', timeZone: 'Europe/Warsaw' })

/** The three stops of an order, with where it is now. */
export function trackOf(order: MyCoinOrder): { name: string; text: string; at: 'was' | 'on' | '' }[] {
  const done = order.status === 'done'
  const where = order.discord ? 'Discordzie' : 'Instagramie'
  return [
    { name: CAME[order.source].stop, text: `${date.format(new Date(order.createdAt))}, ${order.source === 'shop' ? 'zapłacone' : 'nic nie płacisz'}`, at: 'was' },
    { name: 'Umawiamy odbiór', text: done ? PICKUPS[order.pickup].when : `piszemy na ${where}`, at: done ? 'was' : 'on' },
    {
      name: 'Do ręki',
      text: done ? `numer ${order.serial}, odebrana${order.closedAt ? ` ${date.format(new Date(order.closedAt))}` : ''}` : 'w szkole, z karteczką do środka gry',
      at: done ? 'was' : '',
    },
  ]
}
