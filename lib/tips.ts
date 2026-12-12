/**
 * Loading-screen tips.
 *
 * Short pieces of Polish advice shown at the moments the player is already
 * waiting: the solo panorama loader, the matchmaking queue, every (app)
 * loading screen. Every tip below describes something the app does today.
 * Where a number belongs to a rule that lives in code (mode rules, power-up
 * earning, the daily chest, bundle discount, the pass length) it is read from
 * that module, so a tip cannot drift from the game. The rest are copied from
 * the route or config that owns them (`lib/gameSettings.ts`,
 * `app/api/referrals`, `app/api/boost/activate`).
 *
 * This module is imported by client components (`features/tips/TipRotator.tsx`),
 * so it may only import pure modules: no Prisma, no React.
 *
 * TO ADD A TIP: append an entry with a unique `id`, keep it to one or two
 * short sentences (about 120 characters, so it fits the strip on a phone),
 * second person, informal. Never use the em dash character.
 */

import type { GGIconGroup } from '@/lib/ggAssets'
import { DAILY_GEM_MILESTONE, DAILY_MILESTONE_GEMS, DAILY_STREAK_BONUS_CAP_PCT, DAILY_STREAK_BONUS_PER_DAY } from '@/lib/dailyChest'
import { PERFECT_RADIUS_PX, PERFECT_RADIUS_TIGHT_PX } from '@/lib/scoreUtils'
import { SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import { BUNDLE_DISCOUNT_PERCENT } from '@/lib/shopBundles'
import { MODE_RULES } from '@/lib/versusModes'
import { COMEBACK_ROUNDS, GREAT_ROUND_SCORE, POWER_UPS, STREAK_ROUNDS, STREAK_SCORE } from '@/lib/versusPowerUps'
import { DEFAULT_START_HP, POWER_UP_MAX_HELD } from '@/lib/versusTypes'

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

/** A key into the art manifest's icon set, fed straight to `GGIcon` / `ggIcon`. */
export interface TipIcon {
  group: GGIconGroup
  name: string
}

export interface Tip {
  /** Stable key, used for React lists and to keep the pool deterministic. */
  id: string
  /** Polish, second person, informal. One or two short sentences. */
  text: string
  category?: TipCategory
  icon?: TipIcon
}

const M = MODE_RULES
const P = POWER_UPS

export const TIPS: readonly Tip[] = [
  // ── Gameplay ────────────────────────────────────────────────────────────
  {
    id: 'wrong-floor',
    category: 'gameplay',
    icon: { group: 'ui', name: 'bubble-alert' },
    text: 'Złe piętro to twarde zero, nawet jeśli pinezka stoi idealnie. Najpierw ustal piętro, potem celuj.',
  },
  {
    id: 'perfect-radius',
    category: 'gameplay',
    icon: { group: 'fun', name: 'target' },
    text: `Wokół celu masz ${PERFECT_RADIUS_PX} px zapasu na komplet 500 punktów. Modyfikator Precyzja ścina go do ${PERFECT_RADIUS_TIGHT_PX} px.`,
  },
  {
    id: 'look-around',
    category: 'gameplay',
    icon: { group: 'nature', name: 'compass' },
    text: 'Nie strzelaj z marszu, obróć się dookoła. Numery sal, gabloty i tablice zdradzają więcej niż sam korytarz.',
  },
  {
    id: 'timeout',
    category: 'gameplay',
    icon: { group: 'fun', name: 'hourglass' },
    text: 'Zegar dobił do zera? Runda leci za 0 i czytasz „Za późno!”. Pinezka na czuja zawsze bije brak pinezki.',
  },
  {
    id: 'low-time',
    category: 'gameplay',
    icon: { group: 'nature', name: 'fire' },
    text: 'Ekran czerwienieje i bije serce? To ostatnie sekundy rundy, strzelaj. Efekt wyłączysz w Ustawieniach.',
  },
  {
    id: 'hotkey-help',
    category: 'gameplay',
    icon: { group: 'object', name: 'key' },
    text: 'W rundzie [?] pokazuje wszystkie skróty. [Spacja] albo [Enter] zgaduje, [R] wraca do widoku startowego.',
  },

  // ── Reading the plan, walking the school ───────────────────────────────
  {
    id: 'map-key',
    category: 'map',
    icon: { group: 'object', name: 'key' },
    text: '[M] albo [Tab] otwiera i zamyka mapę, a cyfry od 1 do 5 przeskakują między piętrami.',
  },
  {
    id: 'floor-tabs',
    category: 'map',
    icon: { group: 'nature', name: 'map-pin' },
    text: 'Przeklikaj piętra na planie, zanim potwierdzisz: P1 i P3 potrafią wyglądać bliźniaczo.',
  },
  {
    id: 'explore-walk',
    category: 'map',
    icon: { group: 'emoji', name: 'footprint' },
    text: 'W Eksploruj chodzisz po szkole po strzałkach na podłodze. Każda ma podpis, dokąd prowadzi.',
  },
  {
    id: 'explore-route',
    category: 'map',
    icon: { group: 'nature', name: 'compass' },
    text: 'Nie wiesz, gdzie jest sala? W Eksploruj wpisz ją w „Jak dojść do…” i idź po wyznaczonej trasie.',
  },
  {
    id: 'explore-minimap',
    category: 'map',
    icon: { group: 'nature', name: 'globe' },
    text: 'Na telefonie mały plan w rogu widoku 360 otwiera duży. Kropki na planie to miejsca, do których od razu skoczysz.',
  },

  // ── Boosty i mnożniki ───────────────────────────────────────────────────
  {
    id: 'xp-boost',
    category: 'boost',
    icon: { group: 'ui', name: 'lightning-bolt' },
    text: 'XP Boost trzyma 20 minut. Odpalaj go z ekwipunku dopiero wtedy, gdy naprawdę siadasz do grania.',
  },
  {
    id: 'coins-boost',
    category: 'boost',
    icon: { group: 'object', name: 'wallet' },
    text: 'Coins Boost działa 20 minut. Włącz go przed serią gier, nie na zapas.',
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
    text: 'Bez ruchu i bez zoomu to Hardcore: +50% diamentów, jeśli wytrzymasz.',
  },

  // ── Gra online: tryby ───────────────────────────────────────────────────
  {
    id: 'versus-modes',
    category: 'versus',
    icon: { group: 'fun', name: 'flag' },
    text: 'Online gra się aż w 8 trybach, od spokojnego Klasyka po Nagłą śmierć. Spróbuj każdego choć raz.',
  },
  {
    id: 'mode-standard',
    category: 'versus',
    icon: { group: 'fun', name: 'trophy' },
    text: `${M.standard.label}: wszyscy grają każdą rundę, wygrywa najwyższa suma. Prosto i uczciwie.`,
  },
  {
    id: 'mode-health-loss',
    category: 'versus',
    icon: { group: 'ui', name: 'heart' },
    text: `${M.health_loss.label}: wynik pod progiem rundy zjada ci HP, a próg rośnie co rundę. Zostaje ostatni z HP.`,
  },
  {
    id: 'mode-best-score',
    category: 'versus',
    icon: { group: 'fun', name: 'chart' },
    text: `${M.best_score.label}: po każdej rundzie odpada najsłabszy wynik. Bądź gdziekolwiek, byle nie na dnie.`,
  },
  {
    id: 'mode-duel',
    category: 'versus',
    icon: { group: 'emoji', name: 'fist-bump' },
    text: `${M.duel.label}: jeden na jednego, po ${DEFAULT_START_HP} HP. Słabszy w rundzie traci różnicę punktów, a później boli coraz mocniej.`,
  },
  {
    id: 'mode-blitz',
    category: 'versus',
    icon: { group: 'nature', name: 'lightning' },
    text: `${M.blitz.label}: rundy po ${M.blitz.fixedTime ?? 20} sekund. Im szybciej strzelisz, tym więcej punktów zostaje.`,
  },
  {
    id: 'mode-class-teams',
    category: 'versus',
    icon: { group: 'object', name: 'backpack' },
    text: `${M.class_teams.label}: grasz za swoją klasę. W każdej rundzie liczy się średnia klasy, więc nie odpuszczaj ani jednego strzału.`,
  },
  {
    id: 'mode-coop',
    category: 'versus',
    icon: { group: 'emoji', name: 'robot' },
    text: `${M.coop.label}: cała ekipa kontra bot. Średnia drużyny staje do jego wyniku w każdej rundzie.`,
  },
  {
    id: 'mode-sudden-death',
    category: 'versus',
    icon: { group: 'emoji', name: 'skull' },
    text: `${M.sudden_death.label}: złe piętro albo brak strzału i odpadasz. Dalej oglądasz jako widz.`,
  },
  {
    id: 'versus-gems',
    category: 'versus',
    icon: { group: 'nature', name: 'star' },
    text: `${M.coop.label} daje +${M.coop.gemBonus}% diamentów za wygraną, ${M.health_loss.label} i ${M.sudden_death.label} po +${M.health_loss.gemBonus}%.`,
  },
  {
    id: 'quick-match',
    category: 'versus',
    icon: { group: 'ui', name: 'play' },
    text: `Szybki mecz ma dwie kolejki: ${M.standard.label} i ${M.blitz.label}. Wybierz, na co masz dziś refleks.`,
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

  // ── Gra online: power-upy ───────────────────────────────────────────────
  {
    id: 'powerup-earn',
    category: 'versus',
    icon: { group: 'fun', name: 'gift' },
    text: `Power-upy wpadają w meczach online: za ${GREAT_ROUND_SCORE}+ pkt w rundzie, ${STREAK_ROUNDS} rundy z rzędu po ${STREAK_SCORE}+ albo ${COMEBACK_ROUNDS} razy na ostatnim miejscu.`,
  },
  {
    id: 'powerup-use',
    category: 'versus',
    icon: { group: 'ui', name: 'lightning-bolt' },
    text: `Power-upa odpalasz klawiszem [Q] albo [E], na telefonie stuknięciem. Jeden na rundę, w kieszeni najwyżej ${POWER_UP_MAX_HELD}.`,
  },
  {
    id: 'powerup-kinds',
    category: 'versus',
    icon: { group: 'ui', name: 'shield' },
    text: `${P.shield.label} blokuje następną utratę HP, ${P.narrow.label} rysuje koło z celem, a ${P.floor_hint.label} zdradza piętro.`,
  },
  {
    id: 'powerup-secret',
    category: 'versus',
    icon: { group: 'emoji', name: 'wink' },
    text: 'Rywale widzą tylko, że użyłeś power-upa. Którego, nie wiedzą. Niech zgadują.',
  },
  {
    id: 'powerup-off',
    category: 'versus',
    icon: { group: 'ui', name: 'gear' },
    text: 'Wolisz bez power-upów? Wyłącz je w Ustawieniach. Host może je też zgasić dla całego pokoju.',
  },

  // ── Karnet i progresja ──────────────────────────────────────────────────
  {
    id: 'season-pass',
    category: 'progression',
    icon: { group: 'fun', name: 'treasure-chest' },
    text: `Karnet sezonu „Plan lekcji” ma ${SEASON_TRACK_LENGTH} poziomów. Każdy XP z gry to też punkt karnetu.`,
  },
  {
    id: 'season-level',
    category: 'progression',
    icon: { group: 'nature', name: 'mountain' },
    text: 'Nowy sezon zeruje punkty karnetu, ale nie twój poziom konta. Poziom zostaje z tobą na zawsze.',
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
    text: `Codzienna skrzynka rośnie z serią: +${DAILY_STREAK_BONUS_PER_DAY}% za dzień, do +${DAILY_STREAK_BONUS_CAP_PCT}%. Co ${DAILY_GEM_MILESTONE}. dzień dosypuje ${DAILY_MILESTONE_GEMS} diamentów.`,
  },
  {
    id: 'badges',
    category: 'progression',
    icon: { group: 'fun', name: 'trophy' },
    text: 'Odznaki przychodzą same: za serię dni, poziom konta i wygrane w versus z ludźmi. Zobaczysz je na profilu.',
  },

  // ── Sklep ───────────────────────────────────────────────────────────────
  {
    id: 'shop-buy',
    category: 'economy',
    icon: { group: 'object', name: 'shopping-cart' },
    text: 'Monety idą na kosmetykę: ramki, motywy, czcionki, tytuły, style nicku, pinezki i naklejki do czatu.',
  },
  {
    id: 'shop-rotation',
    category: 'economy',
    icon: { group: 'fun', name: 'hourglass' },
    text: 'Sklep kręci się codziennie, a rzecz stoi na półce kilka dni. Przegapisz ją? Wróci, gdy przyjdzie jej kolej.',
  },
  {
    id: 'shop-no-exclusives',
    category: 'economy',
    icon: { group: 'fun', name: 'treasure-chest' },
    text: 'Zero ekskluzywów: każda nagroda z karnetu trafia też do sklepu. Ominęło cię coś? Poczekaj na rotację.',
  },
  {
    id: 'shop-permanent',
    category: 'economy',
    icon: { group: 'object', name: 'key' },
    text: '„Stała oferta” nigdy nie znika z półki. Reszta przychodzi i odchodzi z rotacją.',
  },
  {
    id: 'shop-try-on',
    category: 'economy',
    icon: { group: 'object', name: 'sunglasses' },
    text: 'Nie kupuj w ciemno: Przymierzalnia pokaże przedmiot na twoim wyglądzie, zanim wydasz monety.',
  },
  {
    id: 'shop-bundles',
    category: 'economy',
    icon: { group: 'object', name: 'backpack' },
    text: `Zestawy są ${BUNDLE_DISCOUNT_PERCENT}% taniej i liczą tylko to, czego jeszcze nie masz.`,
  },
  {
    id: 'shop-equip',
    category: 'economy',
    icon: { group: 'object', name: 'hat' },
    text: 'Kupione to jeszcze nie założone. Na profilu otwórz „Twoje przedmioty” i kliknij „Załóż”.',
  },
  {
    id: 'shop-daily-free',
    category: 'economy',
    icon: { group: 'ui', name: 'bubble-treasure' },
    text: 'W sklepie codziennie czeka coś gratis. Odbierz, zanim dzień się skończy.',
  },

  // ── Znajomi ─────────────────────────────────────────────────────────────
  {
    id: 'duel',
    category: 'social',
    icon: { group: 'emoji', name: 'fist-bump' },
    text: 'Znajomy online? Kliknij „Wyzwij”, a on ma 30 sekund, żeby przyjąć pojedynek.',
  },
  {
    id: 'party-invite',
    category: 'social',
    icon: { group: 'emoji', name: 'peace-hand' },
    text: 'W swoim pokoju kliknij „Zaproś znajomych”. Kto jest offline, znajdzie zaproszenie w powiadomieniach.',
  },
  {
    id: 'friends-hub',
    category: 'social',
    icon: { group: 'emoji', name: 'smiley' },
    text: 'Na /znajomi masz wszystko: znajomych, zaproszenia, wyszukiwarkę, sugestie i swój kod QR.',
  },
  {
    id: 'privacy-online',
    category: 'social',
    icon: { group: 'ui', name: 'gear' },
    text: 'Czy widać, że jesteś online, i kto może cię zapraszać, ustawisz w Ustawieniach.',
  },
  {
    id: 'referral',
    category: 'social',
    icon: { group: 'emoji', name: 'thumbs-up' },
    text: 'Podeślij znajomemu swój link. Gdy rozegra 10 gier i godzinę w grze, wpada 50 monet i 10 diamentów.',
  },
  {
    id: 'gift',
    category: 'social',
    icon: { group: 'emoji', name: 'heart' },
    text: 'Znajomemu kupisz kosmetyk w prezencie: kliknij „Podaruj” w sklepie albo wejdź na jego profil.',
  },
  {
    id: 'showcase',
    category: 'social',
    icon: { group: 'fun', name: 'trophy' },
    text: 'W Gablocie na profilu przypinasz trzy ulubione przedmioty. Niech wszyscy widzą, czym się chwalisz.',
  },
  {
    id: 'chat',
    category: 'social',
    icon: { group: 'ui', name: 'bubble-dots' },
    text: 'W czacie pokoju działają naklejki i szybkie reakcje. Ktoś przesadza? Zgłoś wiadomość jednym kliknięciem.',
  },

  // ── Twój wkład ──────────────────────────────────────────────────────────
  {
    id: 'submit-location',
    category: 'community',
    icon: { group: 'fun', name: 'rocket' },
    text: 'Zrób panoramę 360° telefonem i wrzuć ją w „Dodaj lokację”. Po akceptacji moderacji trafi do gry.',
  },
  {
    id: 'classes',
    category: 'community',
    icon: { group: 'object', name: 'backpack' },
    text: 'Zapisz się do klasy w zakładce Klasy. Każda gra dorzuca jej punkty, a klasowy karnet odblokowujecie razem.',
  },
  {
    id: 'bug-catcher',
    category: 'community',
    icon: { group: 'emoji', name: 'ladybug' },
    text: 'Znalazłeś błąd? Opisz go w Kontakcie. Za potwierdzone zgłoszenie dostajesz odznakę Łowca bugów.',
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
