import type { AdminPopup, PopupAudience } from '@/lib/apiTypes'

/** What every call of /api/admin/popups answers with. */
export interface PopupsAnswer {
  popups: AdminPopup[]
}

export const AUDIENCE: Record<PopupAudience, string> = {
  all: 'Wszyscy',
  no_class: 'Bez klasy',
  few_friends: 'Mniej niż 3 znajomych',
  no_school: 'Bez Gorka API',
  new_players: 'Nowi gracze',
}

/** Where the button can lead: pages that exist, and our Discord, which is stored as a word (lib/popups.ts). */
export const POPUP_TARGETS = [
  { to: '/home', name: 'Graj' },
  { to: '/shop', name: 'Sklep' },
  { to: '/shop?moneta=1', name: 'GorkaCoin' },
  { to: '/klasy', name: 'Klasy' },
  { to: '/znajomi', name: 'Znajomi' },
  { to: '/znajomi?tab=zapros', name: 'Zaproszenia' },
  { to: '/level-rewards', name: 'Karnet' },
  { to: '/earn', name: 'Zarabianie' },
  { to: '/leaderboard', name: 'Ranking' },
  { to: '/leaderboard?okres=miesiac', name: 'Ranking miesiąca' },
  { to: '/puzzle', name: 'Puzzle dnia' },
  { to: '/versus', name: 'Versus' },
  { to: '/lern-map', name: 'Plan szkoły' },
  { to: '/submit-location', name: 'Dodaj miejsce' },
  { to: '/profile?tab=ustawienia', name: 'Ustawienia' },
  { to: 'discord', name: 'Discord' },
] as const

/** Its name, or the address itself when somebody stored one that is not on the list. */
export const targetName = (to: string) => POPUP_TARGETS.find((t) => t.to === to)?.name ?? to
