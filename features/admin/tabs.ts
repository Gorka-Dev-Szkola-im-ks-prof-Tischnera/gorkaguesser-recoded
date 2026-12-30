/** The tabs of the panel. Each has an address, /admin?tab=monety, so a notification or a colleague can link straight to it. */

/** The two addresses of the panel: everything for an admin, and only what a moderator may do. */
export type PanelBase = '/admin' | '/moderate'

export type TabId =
  | 'przegląd' | 'użytkownicy' | 'monety' | 'popupy' | 'lokalizacje' | 'kosmetyki' | 'kody' | 'sezon' | 'zgłoszenia'
  | 'wiadomości' | 'anty-bot' | 'ogłoszenia' | 'klasy' | 'statystyki'

export interface Tab {
  id: TabId
  name: string
  /** next to the title: what one does here */
  note: string
  /** moderators have it too; without it only admins do */
  staff?: true
  /** what /moderate shows an admin on top of the moderators' tabs */
  alsoModerate?: true
  /** below the line: opened less often */
  rare?: true
}

export const TABS: readonly Tab[] = [
  { id: 'przegląd', name: 'Przegląd', note: 'Co się dzieje dziś' },
  { id: 'użytkownicy', name: 'Użytkownicy', note: 'Szukaj, nadaj walutę, zbanuj' },
  { id: 'monety', name: 'Monety', note: 'Kto kupił GorkaCoina i co z nią dalej' },
  { id: 'popupy', name: 'Popupy', note: 'Co wyskakuje graczom po wejściu do gry' },
  { id: 'lokalizacje', name: 'Lokalizacje', note: 'Panoramy, pinezki celu i zgłoszenia od graczy', staff: true },
  { id: 'kosmetyki', name: 'Kosmetyki', note: 'Co jest w sklepie i w którym sezonie' },
  { id: 'kody', name: 'Kody', note: 'Kody na monety i klejnoty' },
  { id: 'sezon', name: 'Sezon', note: 'Stan sezonu i reset' },
  { id: 'zgłoszenia', name: 'Zgłoszenia', note: 'Do rozpatrzenia', staff: true },
  { id: 'wiadomości', name: 'Wiadomości', note: 'Co gracze piszą przez Kontakt', staff: true, rare: true },
  { id: 'anty-bot', name: 'Anty-bot', note: 'Podejrzane wyniki i powiązane konta', staff: true, rare: true },
  { id: 'ogłoszenia', name: 'Ogłoszenia', note: 'Do wszystkich w grze albo mailem do jednej osoby', alsoModerate: true, rare: true },
  { id: 'klasy', name: 'Klasy', note: 'Dodaj klasę, zmień kolor, schowaj starą', rare: true },
  { id: 'statystyki', name: 'Statystyki', note: 'Liczby od początku gry i z ostatnich 30 dni', rare: true },
]

/** Pages of their own that belong to the panel. */
export const EDITORS = [
  { href: '/admin/lern-map', name: 'Plan szkoły', note: 'Sale i miejsca na planie w Eksploruj', staff: true },
  { href: '/admin/lern-map/polaczenia', name: 'Połączenia', note: 'Którędy przechodzi się między panoramami', staff: true },
  { href: '/admin/puzzle', name: 'Puzzle dnia', note: 'Zdjęcie na każdy dzień', staff: false },
] as const

export type EditorHref = (typeof EDITORS)[number]['href']

/** Addresses from before the redesign, still in old notifications and bookmarks. */
const OLD_IDS: Record<string, TabId> = {
  stats: 'statystyki', users: 'użytkownicy', panoramas: 'lokalizacje', upload: 'lokalizacje', cosmetics: 'kosmetyki',
  codes: 'kody', season: 'sezon', clans: 'klasy', email: 'ogłoszenia', announcements: 'ogłoszenia', reports: 'zgłoszenia', messages: 'wiadomości',
  anticheat: 'anty-bot',
}

const plain = (s: string) => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export function tabsFor(base: PanelBase, isAdmin: boolean): Tab[] {
  return TABS.filter((t) => (base === '/admin' ? isAdmin : t.staff || (isAdmin && t.alsoModerate)))
}

/** The tab an address asks for, typed with or without the Polish letters; the first one that person has when it names none of theirs. */
export function pickTab(asked: string | undefined, tabs: Tab[], base: PanelBase): Tab {
  const id = asked && (OLD_IDS[asked] ?? TABS.find((t) => plain(t.id) === plain(asked))?.id)
  const home: TabId = base === '/admin' ? 'przegląd' : 'zgłoszenia'
  return tabs.find((t) => t.id === id) ?? tabs.find((t) => t.id === home) ?? tabs[0]
}

/** The address of a tab, with whatever else it should open with: tabHref('/admin', 'lokalizacje', { stan: 'sprawdź' }). */
export function tabHref(base: PanelBase, id: TabId, more: Record<string, string | number> = {}): string {
  const query = new URLSearchParams({ tab: id })
  for (const [key, value] of Object.entries(more)) query.set(key, String(value))
  return `${base}?${query}`
}
