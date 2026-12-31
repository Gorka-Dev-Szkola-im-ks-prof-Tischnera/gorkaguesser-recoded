import { ROUNDS_PER_GAME } from '@/lib/constants'
import { MODE_RULES } from '@/lib/versusModes'

/** The modes of the play screen, in the order they are swiped through and numbered. */
export const MODE_IDS = ['solo', 'versus', 'puzzle', 'quick', 'explore'] as const
export type ModeId = (typeof MODE_IDS)[number]

export interface Mode {
  id: ModeId
  name: string
  /** under its icon and under GRAJ */
  short: string
  /** the big lettering, a word a line */
  title: string[]
  /** the strip of tape under it */
  blurb: string
  icon: string
  /** where GRAJ leads; empty while a guest has not typed the whole code of a room */
  href: string
  /** what GRAJ says while it works, and the line under it */
  search: string
  doing: string
  /** how long that lasts, in milliseconds */
  wait: number
  /** what it says then, and the line under it. Not for the two that look for people: only the next page knows whether there was anybody */
  found?: string
  bye?: string
}

const SEATS = Math.max(...Object.values(MODE_RULES).map((m) => m.maxPlayers))

export const MODES: readonly Mode[] = [
  { id: 'solo', name: 'Solo', short: 'SOLO', title: ['SOLO'], blurb: `${ROUNDS_PER_GAME} rund · XP i monety`, icon: 'ic-pin', href: '/game', search: 'LOSUJĘ MIEJSCE', doing: 'Wybieram panoramę', wait: 1500, found: 'START!', bye: 'Powodzenia' },
  { id: 'versus', name: 'Versus', short: 'VERSUS', title: ['VERSUS'], blurb: `Na żywo · do ${SEATS} graczy`, icon: 'ic-fist', href: '/versus', search: 'SZUKAM GRY', doing: 'Szukam graczy online', wait: 1500 },
  { id: 'puzzle', name: 'Puzzle dnia', short: 'PUZZLE', title: ['PUZZLE', 'DNIA'], blurb: 'Ułóż i zgadnij · nowe co dobę', icon: 'ic-puzzle', href: '/puzzle', search: 'TASUJĘ PUZZLE', doing: 'Rozkładam kawałki', wait: 1500, found: 'START!', bye: 'Powodzenia' },
  { id: 'quick', name: 'Szybki mecz', short: 'SZYBKI', title: ['SZYBKI', 'MECZ'], blurb: 'Jeden klik, losowy rywal', icon: 'ic-bolt', href: '/versus?quick=1', search: 'SZUKAM RYWALA', doing: 'Losuję przeciwnika', wait: 1500 },
  { id: 'explore', name: 'Eksploruj', short: 'MAPA', title: ['EKSPLORUJ'], blurb: 'Mapa szkoły · znajdź salę', icon: 'ic-compass', href: '/lern-map', search: 'OTWIERAM MAPĘ', doing: 'Ładuję plan szkoły', wait: 1500, found: 'START!', bye: 'Miłego zwiedzania' },
]

/** Without an account: Solo without a clock, and a room of Versus joined by its code. The rest is there with a padlock on it. */
export const GUEST_MODES: readonly Mode[] = MODES.map((m) => {
  if (m.id === 'solo') return { ...m, blurb: `${ROUNDS_PER_GAME} rund · bez zegara`, href: '/guest-game' }
  if (m.id === 'versus') return { ...m, blurb: 'Masz kod? Wpisz go i grasz', search: 'ŁĄCZĘ Z POKOJEM', wait: 1700, found: 'JESTEŚ W POKOJU!', bye: 'Ekipa już czeka w lobby' }
  return m
})
export const needsAccount = (id: ModeId): id is 'puzzle' | 'quick' | 'explore' => id !== 'solo' && id !== 'versus'

/** The mode picked last, in a cookie, so that the server draws the page with it. No cookie: this browser has never changed the mode, and gets the hint that there is more to the sides. */
export const MODE_COOKIE = 'gg_mode'
export const MODE_DAYS = 365

export function readMode(cookie: string | undefined, guest: boolean): ModeId {
  const id = MODE_IDS.find((m) => m === cookie)
  return id && !(guest && needsAccount(id)) ? id : 'solo'
}
