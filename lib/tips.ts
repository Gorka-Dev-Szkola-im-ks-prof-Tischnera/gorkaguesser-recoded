/**
 * Loading-screen tips.
 *
 * Short pieces of Polish advice shown at the moments the player is already
 * waiting — the solo panorama loader, the matchmaking queue, the quick-play
 * overlay. Every tip below describes something the app actually does; when a
 * number appears here it is copied from the route or config that owns it
 * (`lib/gameSettings.ts`, `app/api/rewards/daily`, `app/api/referrals`, …).
 *
 * TO ADD A TIP: append an entry with a unique `id`, keep it to one or two
 * sentences, second person, informal.
 */

import type { GGIconGroup } from '@/lib/ggAssets'

/** Lets a caller bias a rotator towards the screen it sits on. */
export type TipCategory =
  | 'gameplay'
  | 'map'
  | 'boost'
  | 'versus'
  | 'progression'
  | 'economy'
  | 'social'
  | 'community'

/** A key into the art manifest's icon set — fed straight to `GGIcon` / `ggIcon`. */
export interface TipIcon {
  group: GGIconGroup
  name: string
}

export interface Tip {
  /** Stable key — used for React lists and to keep the pool deterministic. */
  id: string
  /** Polish, second person, informal. One or two sentences. */
  text: string
  category?: TipCategory
  icon?: TipIcon
}

export const TIPS: readonly Tip[] = [
  // ── Gameplay ────────────────────────────────────────────────────────────
  {
    id: 'wrong-floor',
    category: 'gameplay',
    icon: { group: 'ui', name: 'bubble-alert' },
    text: 'Złe piętro to twarde zero — nawet jeśli pinezka stoi idealnie. Najpierw ustal kondygnację, potem celuj.',
  },
  {
    id: 'perfect-radius',
    category: 'gameplay',
    icon: { group: 'fun', name: 'target' },
    text: 'Wokół celu masz 30 px zapasu na komplet 500 punktów. Modyfikator Precyzja ścina ten zapas do 15 px.',
  },
  {
    id: 'look-around',
    category: 'gameplay',
    icon: { group: 'nature', name: 'compass' },
    text: 'Nie strzelaj z marszu — obróć się dookoła. Numery sal, gabloty i tablice ogłoszeń zdradzają więcej niż sam korytarz.',
  },
  {
    id: 'timeout',
    category: 'gameplay',
    icon: { group: 'fun', name: 'hourglass' },
    text: 'Gdy zegar dobije do zera, runda leci za 0 punktów. Lepiej postawić pinezkę na czuja niż nie postawić wcale.',
  },

  // ── Reading the plan ────────────────────────────────────────────────────
  {
    id: 'map-key',
    category: 'map',
    icon: { group: 'object', name: 'key' },
    text: 'Na klawiaturze [M] otwiera i zamyka mapę. Szybciej niż mierzenie w róg ekranu.',
  },
  {
    id: 'floor-tabs',
    category: 'map',
    icon: { group: 'nature', name: 'map-pin' },
    text: 'Przeklikaj piętra na planie, zanim potwierdzisz — P1 i P3 potrafią wyglądać bliźniaczo.',
  },

  // ── Boosty i mnożniki ───────────────────────────────────────────────────
  {
    id: 'xp-boost',
    category: 'boost',
    icon: { group: 'ui', name: 'lightning-bolt' },
    text: 'Siadasz na dłużej? Odpal XP Boost z ekwipunku na profilu — trzyma 24 h, szkoda go na jedną rundę.',
  },
  {
    id: 'coins-boost',
    category: 'boost',
    icon: { group: 'object', name: 'wallet' },
    text: 'Coins Boost działa 12 h. Włącz go wtedy, kiedy zbierasz na coś drogiego ze sklepu.',
  },
  {
    id: 'modifiers',
    category: 'boost',
    icon: { group: 'fun', name: 'palette' },
    text: 'Modyfikatory nic nie kosztują, a podbijają wypłatę: Inwersja +25% XP i monet, Mgła Wojny +20%.',
  },
  {
    id: 'time-gems',
    category: 'boost',
    icon: { group: 'nature', name: 'lightning' },
    text: 'Krótsza runda to więcej diamentów. 15 sekund daje +50%, 30 sekund +30%.',
  },
  {
    id: 'restriction-gems',
    category: 'boost',
    icon: { group: 'nature', name: 'fire' },
    text: 'Bez ruchu i bez zoomu to Hardcore — +50% diamentów, jeśli wytrzymasz.',
  },

  // ── Wersus ──────────────────────────────────────────────────────────────
  {
    id: 'versus-modes',
    category: 'versus',
    icon: { group: 'fun', name: 'flag' },
    text: 'Wersus ma trzy tryby: Klasyk na sumę punktów, Utratę HP i Najlepszy wynik z eliminacją po rundzie.',
  },
  {
    id: 'versus-gems',
    category: 'versus',
    icon: { group: 'nature', name: 'star' },
    text: 'Utrata HP dorzuca +25% diamentów, Najlepszy wynik +20%. Wybieraj tryb świadomie.',
  },
  {
    id: 'versus-private',
    category: 'versus',
    icon: { group: 'object', name: 'lock' },
    text: 'Prywatny pokój wpuszcza tylko po kodzie. Wyślij go ekipie i grajcie po swojemu.',
  },
  {
    id: 'versus-suggest',
    category: 'versus',
    icon: { group: 'ui', name: 'bubble-dots' },
    text: 'Nie jesteś hostem? Kliknij „Zaproponuj” w lobby i podeślij mu swoje ustawienia rundy.',
  },

  // ── Karnet i progresja ──────────────────────────────────────────────────
  {
    id: 'karnet',
    category: 'progression',
    icon: { group: 'fun', name: 'treasure-chest' },
    text: 'Karnet to 50 poziomów nagród na sezon. Każde XP z gry przesuwa cię wyżej.',
  },
  {
    id: 'quests',
    category: 'progression',
    icon: { group: 'fun', name: 'checkmark' },
    text: 'Na Karnecie czekają zadania dzienne i tygodniowe. Odświeżają się same, więc zaglądaj tam po monety.',
  },
  {
    id: 'daily-streak',
    category: 'progression',
    icon: { group: 'fun', name: 'gift' },
    text: 'Odbieraj dzienną nagrodę bez przerw — seria dobija bonus do +50%, a co piąty dzień dosypuje 10 diamentów.',
  },

  // ── Sklep ───────────────────────────────────────────────────────────────
  {
    id: 'shop-buy',
    category: 'economy',
    icon: { group: 'object', name: 'shopping-cart' },
    text: 'Monety idą na kosmetykę: ramki avatara, motywy profilu, czcionki i tytuły.',
  },
  {
    id: 'shop-equip',
    category: 'economy',
    icon: { group: 'object', name: 'hat' },
    text: 'Kupione to jeszcze nie założone. Wejdź w Profil → Ekwipunek i kliknij „Załóż”.',
  },
  {
    id: 'shop-daily-free',
    category: 'economy',
    icon: { group: 'ui', name: 'bubble-treasure' },
    text: 'Codziennie jedna rzecz w sklepie ma plakietkę „Darmowy dziś”. Nie zostawiaj jej.',
  },

  // ── Znajomi ─────────────────────────────────────────────────────────────
  {
    id: 'referral',
    category: 'social',
    icon: { group: 'emoji', name: 'fist-bump' },
    text: 'Podeślij znajomemu swój kod polecający. Gdy rozegra 10 gier i godzinę w grze, wpada 50 monet i 10 diamentów.',
  },
  {
    id: 'gift',
    category: 'social',
    icon: { group: 'emoji', name: 'heart' },
    text: 'Kosmetyk możesz komuś kupić w prezencie prosto z jego profilu.',
  },

  // ── Twój wkład ──────────────────────────────────────────────────────────
  {
    id: 'submit-location',
    category: 'community',
    icon: { group: 'fun', name: 'rocket' },
    text: 'Zrób panoramę 360° telefonem i wrzuć ją w „Dodaj lokację”. Po akceptacji moderacji trafi do gry.',
  },
]

/**
 * Tips a screen should draw from. Passing a category narrows the pool to that
 * category; a category nothing matches falls back to the whole set so a
 * rotator is never left with nothing to show.
 */
export function tipsFor(category?: TipCategory): readonly Tip[] {
  if (!category) return TIPS
  const picked = TIPS.filter((tip) => tip.category === category)
  return picked.length > 0 ? picked : TIPS
}
