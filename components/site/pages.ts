import type { PageLook } from '@/components/redesign/GamePage'

/** One page to read: where it lives, its chip in the row on top, and the head GamePage draws. */
interface PageHead {
  href: string
  /** on the chip in the row on top; a page without one is not in the row */
  chip?: string
  /** read out by screen readers */
  name: string
  /** drawn on the screen */
  title: string
  look: PageLook
  icon: string
  tape: string
  /** biggest title size on [phone, computer] */
  max: [number, number]
}

/** In the order of the row on top. */
export const READ_PAGES = {
  about: { href: '/o-nas', chip: 'O grze', name: 'O grze', title: 'O GRZE', look: 'rank', icon: 'ic-pin', tape: 'Kto, po co i jak to działa', max: [66, 78] },
  how: { href: '/jak-grac', chip: 'Jak grać', name: 'Jak grać', title: 'JAK GRAĆ', look: 'pass', icon: 'i-target', tape: 'Cały poradnik na 3 minuty', max: [58, 79] },
  modes: { href: '/tryby', chip: 'Tryby', name: 'Tryby gry', title: 'TRYBY GRY', look: 'shop', icon: 'ic-fist', tape: 'Osiem online, trzy w pojedynkę', max: [54, 80] },
  faq: { href: '/faq', chip: 'Pytania', name: 'Pytania', title: 'PYTANIA', look: 'friends', icon: 'i-chat', tape: 'Krótkie odpowiedzi, bez ściemy', max: [60, 89] },
  contact: { href: '/contact', chip: 'Kontakt', name: 'Kontakt', title: 'KONTAKT', look: 'me', icon: 'i-chat', tape: 'Błąd, pomysł albo kłopot z kontem', max: [58, 79] },
  news: { href: '/changelog', chip: 'Nowości', name: 'Nowości', title: 'NOWOŚCI', look: 'me', icon: 'j-rocket', tape: 'Co się zmieniło w grze', max: [56, 82] },
  terms: { href: '/regulamin', chip: 'Regulamin', name: 'Regulamin', title: 'REGULAMIN', look: 'me', icon: 'j-book', tape: 'Krótko i po ludzku', max: [50, 81] },
  privacy: { href: '/privacy', chip: 'Prywatność', name: 'Polityka prywatności', title: 'PRYWATNOŚĆ', look: 'me', icon: 'a-lock', tape: 'Jakie dane, po co i jak długo', max: [44, 72] },
  cookies: { href: '/cookies', chip: 'Cookies', name: 'Cookies i pamięć przeglądarki', title: 'COOKIES', look: 'me', icon: 'j-smile', tape: 'Co zapisujemy w przeglądarce', max: [58, 86] },
  access: { href: '/dostepnosc', chip: 'Dostępność', name: 'Dostępność', title: 'DOSTĘPNOŚĆ', look: 'me', icon: 'j-heart', tape: 'Jak ściszyć tę grę', max: [44, 75] },
  place: { href: '/submit-location', chip: 'Dodaj miejsce', name: 'Dodaj miejsce', title: 'DODAJ MIEJSCE', look: 'pass', icon: 'j-globe', tape: 'Twoje zdjęcie trafi do gry', max: [40, 66] },
  brand: { href: '/branding', name: 'Logo i kolory', title: 'BRANDING', look: 'friends', icon: 'j-smile', tape: 'Logo, kolory i fonty do pobrania', max: [56, 82] },
} as const satisfies Record<string, PageHead>

export type ReadPageId = keyof typeof READ_PAGES

/** What the row on top and a player's settings link to. */
export const PAGE_ROW = Object.entries(READ_PAGES).flatMap(([id, p]) => ('chip' in p ? [{ id: id as ReadPageId, href: p.href, name: p.chip }] : []))

export const CONTACT_MAIL = 'kontakt@gorkaguesser.pl'
/** next.config.ts sends it on to the invite, so the invite is written down once. */
export const DISCORD = '/discord'
export const SETTINGS = '/profile?tab=ustawienia'

/** A part of a page that its contents point to. */
export interface Mark {
  id: string
  name: string
}
