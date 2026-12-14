/**
 * The legal registry: one typed source of truth for the /cookies, /privacy,
 * /regulamin and /dostepnosc pages.
 *
 *   (a) STORAGE_ENTRIES  every cookie, localStorage and sessionStorage key the
 *                        app or a third party it loads writes in the browser
 *   (b) DATA_CATEGORIES  every kind of personal data the server keeps
 *   (c) PROCESSORS       every company or service that handles data for us
 *
 * `npm run legal:check` (scripts/checkLegal.ts) holds this file to the code:
 * it scans app, components, features, lib, server.ts and proxy.ts for every
 * storage and cookie key it can resolve statically, and fails on a key that is
 * missing here or an entry here that no longer exists in the code. Entries a
 * library sets on its own (NextAuth, Google AdSense) and every processor carry
 * `evidence`: a file and a snippet the checker expects to find, so removing
 * the integration also fails the check until this file follows.
 *
 * So when you add browser storage: import or write the key here, run
 * `npm run legal:check`, and the pages pick it up. Keys that live in plain
 * modules are imported (the registry then follows a rename); keys that only
 * exist inside a 'use client' file, or next to Prisma, are spelled out and the
 * checker proves the spelling.
 *
 * Plain module: no React, no Prisma, no 'use client'. Server components and
 * the tsx checker both import it. Do not import it from client code: it is
 * long, and nothing a player's browser runs needs it.
 *
 * UI copy is Polish, and like the rest of the repo it never uses the long
 * dash; use a comma, colon or "·".
 */

import { LOW_TIME_FX_KEY, THEME_STORAGE_KEY } from '@/components/settings/storageKeys'
import { REFERRAL_STORAGE_KEY, REFERRAL_TTL_DAYS } from '@/features/auth/referralCode'
import { LINK_BANNER_DISMISS_DAYS, LINK_BANNER_DISMISS_KEY } from '@/features/auth/linkBannerKey'
import { A11Y_STORAGE_KEY } from '@/lib/accessibility'
import { GORKAAPI_STORAGE_KEY } from '@/lib/gorkaapi/types'
import { MASCOT_PREF_KEY, MASCOT_SEEN_KEY } from '@/lib/mascot'
import { CHAT_HISTORY_MAX } from '@/lib/versusChat'

/* ── Dates and change notes ─────────────────────────────────────────────── */

/** The day the four legal pages were last revised together. */
export const LEGAL_UPDATED = { iso: '2026-12-12', label: '12 grudnia 2026' } as const

export type LegalPageId = 'cookies' | 'privacy' | 'regulamin' | 'dostepnosc'

/** "Co się zmieniło": what this revision changed, per page, newest first. */
export const LEGAL_CHANGES: Readonly<Record<LegalPageId, readonly string[]>> = {
  cookies: [
    'Sekcja o zgodzie opisuje trzy sytuacje: zanim wybierzesz, po „Tylko niezbędne” i po „Akceptuj”, a także gdzie zapisujemy Twój wybór i co się dzieje z plikami Google, gdy zmienisz zdanie.',
    'Lista powstaje z jednego rejestru, który skrypt porównuje z kodem gry, więc nie ma na niej nic, czego nie zapisujemy, i nie brakuje niczego, co zapisujemy.',
    'Każdy wpis ma kategorię (niezbędne, bezpieczeństwo, funkcjonalne, reklamowe), informację, czy jest nasz, czy zewnętrzny, i funkcję, która go ustawia.',
    'Panel zgody na tej stronie ma teraz te same dwa przyciski co baner: „Tylko niezbędne” i „Akceptuj”.',
    'Usunęliśmy z listy cf_clearance i __cf_bm: serwis ich nie ustawia, a weryfikacja Cloudflare Turnstile działa w osobnej ramce Cloudflare.',
    'Nowa sekcja o tym, gdzie mogą się pojawić reklamy, a gdzie nie pojawią się nigdy.',
  ],
  privacy: [
    'Nowa sekcja „Reklamy Google (AdSense)”: pliki cookie dostawców reklam, co z tego dzieje się u nas, jak wyłączyć reklamy dopasowane do Ciebie i zasady dla osób poniżej 16 lat.',
    'Nowe kategorie danych: znajomi i blokady, status online, czat w wersusie, odznaki, polecenia, karnet sezonowy i ustawienia power-upów.',
    'Lista firm i usług, które przetwarzają dane w naszym imieniu, z informacją, kiedy dostają dane.',
    'Uczciwie o usuwaniu i eksporcie: w aplikacji nie ma jeszcze przycisku, prośbę wysyłasz przez formularz kontaktowy.',
    'Okresy przechowywania opisują to, co serwis naprawdę robi, łącznie z tym, czego nie kasuje automatycznie.',
    'Nowa sekcja „Dlaczego są reklamy?” i zasada: w grze nic nie kupisz za prawdziwe pieniądze.',
  ],
  regulamin: [
    'Nowe konta zakładasz tylko szkolnym kontem GorkaAPI. Stare konta z hasłem działają dalej.',
    'Zasady gry online: wersus, pojedynki, zaproszenia do pokoju, czat, blokowanie i zgłaszanie.',
    'Karnet sezonowy na punkty karnetu, sklep bez przedmiotów na wyłączność i z codzienną rotacją.',
    'Power-upy i jak je wyłączyć, odznaki przyznawane przez administrację, moderacja i odwołania.',
  ],
  dostepnosc: [
    'Tabela klawiszy w grze, w tym M i Tab dla mapy, generowana z tej samej listy, której słucha gra.',
    'Opis przełączników: mniej ruchu, wysoki kontrast, efekt kończącego się czasu i power-upy, z informacją, gdzie je znaleźć.',
    'Chodzenie klawiaturą po szkole w Eksploruj.',
    'Wskazówki dla czytników ekranu (powiadomienia, mapa) i nowa lista znanych ograniczeń.',
  ],
}

/* ── Evidence the checker verifies ──────────────────────────────────────── */

/**
 * Something scripts/checkLegal.ts can see in the repo: a file that must
 * exist, optionally containing a snippet, or a dependency in package.json.
 */
export type Evidence = { file: string; includes?: string } | { dependency: string }

/* ── (a) Browser storage ────────────────────────────────────────────────── */

export type StorageCategory = 'niezbedne' | 'bezpieczenstwo' | 'funkcjonalne' | 'reklamowe'

export const STORAGE_CATEGORIES: Readonly<
  Record<StorageCategory, { label: string; summary: string; consent: boolean }>
> = {
  niezbedne: {
    label: 'Niezbędne',
    summary:
      'Bez nich nie zalogujesz się, nie zagrasz online i strona nie zapamięta Twojej decyzji o plikach cookie. Nie wymagają zgody.',
    consent: false,
  },
  bezpieczenstwo: {
    label: 'Bezpieczeństwo',
    summary:
      'Chronią logowanie i formularze przed podszywaniem się oraz pomagają wykrywać boty i multikonta. Nie wymagają zgody.',
    consent: false,
  },
  funkcjonalne: {
    label: 'Funkcjonalne',
    summary:
      'Twoje własne ustawienia i drobne notatki strony, zapisane tylko w tej przeglądarce. Nie wymagają zgody, bo służą wyłącznie temu, o co prosisz.',
    consent: false,
  },
  reklamowe: {
    label: 'Reklamowe',
    summary:
      'Pliki Google AdSense. Zapisywane wyłącznie po kliknięciu „Akceptuj” i tylko wtedy, gdy w serwisie są włączone miejsca reklamowe.',
    consent: true,
  },
}

export const STORAGE_CATEGORY_ORDER: readonly StorageCategory[] = [
  'niezbedne',
  'bezpieczenstwo',
  'funkcjonalne',
  'reklamowe',
]

export type StorageMechanism = 'cookie' | 'localStorage' | 'sessionStorage'

export const MECHANISM_LABELS: Readonly<Record<StorageMechanism, string>> = {
  cookie: 'plik cookie',
  localStorage: 'localStorage',
  sessionStorage: 'sessionStorage',
}

export interface StorageEntry {
  /**
   * Exact key names as the browser stores them. The first is the one shown
   * first; the rest are other spellings of the same thing (the `__Secure-`
   * prefix NextAuth adds over HTTPS) or a group set together.
   */
  names: readonly string[]
  mechanism: StorageMechanism
  /** `first`: our own. `third`: written by a third party's script or domain. */
  party: 'first' | 'third'
  category: StorageCategory
  /** What it is for, in Polish, one or two sentences. */
  purpose: string
  /** How long it lives, in Polish. */
  lifetime: string
  /** The feature that writes it, in Polish. */
  setBy: string
  /** Not readable by page scripts (httpOnly cookie). */
  httpOnly?: boolean
  /** When it is written at all, if not on every visit. */
  condition?: string
  /**
   * How the checker finds it. `code`: the key must appear in a storage or
   * cookie call the scanner can resolve. `library`: a dependency writes it,
   * so `evidence` must still hold.
   */
  source: { kind: 'code' } | { kind: 'library'; evidence: readonly Evidence[] }
  /** Extra facts in the text (a lifetime, a path) the checker verifies. */
  evidence?: readonly Evidence[]
}

function days(n: number): string {
  return n === 1 ? '1 dzień' : `${n} dni`
}

const UNTIL_CLEARED = 'do wyczyszczenia danych strony w przeglądarce'

const CODE = { kind: 'code' } as const

const ADSENSE_EVIDENCE: readonly Evidence[] = [
  { file: 'app/layout.tsx', includes: 'pagead2.googlesyndication.com/pagead/js/adsbygoogle.js' },
  { file: 'lib/adSlots.ts', includes: 'NEXT_PUBLIC_ADSENSE_SLOT_' },
]

const ADSENSE_CONDITION =
  'Tylko gdy serwis ma włączone choć jedno miejsce reklamowe i dopiero po kliknięciu „Akceptuj”. Po „Tylko niezbędne” Google ich nie zapisuje ani nie odczytuje.'

export const STORAGE_ENTRIES: readonly StorageEntry[] = [
  /* ── Niezbędne ── */
  {
    names: ['authjs.session-token', '__Secure-authjs.session-token'],
    mechanism: 'cookie',
    party: 'first',
    category: 'niezbedne',
    purpose:
      'Utrzymuje Twoje zalogowanie. Zawiera podpisany i zaszyfrowany identyfikator konta, bez hasła. Druga nazwa to ten sam plik na połączeniu HTTPS.',
    lifetime: '30 dni od ostatniej wizyty albo do wylogowania',
    setBy: 'Logowanie (NextAuth)',
    httpOnly: true,
    source: {
      kind: 'library',
      evidence: [
        { dependency: 'next-auth' },
        { file: 'lib/auth.ts', includes: "from 'next-auth'" },
        { file: 'auth.config.ts', includes: "strategy: 'jwt'" },
      ],
    },
  },
  {
    names: ['authjs.callback-url', '__Secure-authjs.callback-url'],
    mechanism: 'cookie',
    party: 'first',
    category: 'niezbedne',
    purpose: 'Pamięta, na którą stronę wrócić po zalogowaniu.',
    lifetime: 'do zamknięcia przeglądarki',
    setBy: 'Logowanie (NextAuth)',
    httpOnly: true,
    source: { kind: 'library', evidence: [{ dependency: 'next-auth' }] },
  },
  {
    names: ['gdpr_consent'],
    mechanism: 'localStorage',
    party: 'first',
    category: 'niezbedne',
    purpose: 'Twoja decyzja z banera cookie: „Akceptuj” albo „Tylko niezbędne”, żeby nie pytać przy każdej wizycie.',
    lifetime: UNTIL_CLEARED,
    setBy: 'Baner cookie i panel zgody na /cookies',
    source: CODE,
  },
  {
    names: [GORKAAPI_STORAGE_KEY],
    mechanism: 'localStorage',
    party: 'first',
    category: 'niezbedne',
    purpose:
      'Przekazuje wynik logowania szkolnym kontem z okienka logowania do karty, z której je otworzyłeś. Kasowany zaraz po odczytaniu.',
    lifetime: 'kilka sekund',
    setBy: 'Logowanie przez GorkaAPI',
    source: CODE,
  },
  {
    names: ['gg-versus-seat'],
    mechanism: 'sessionStorage',
    party: 'first',
    category: 'niezbedne',
    purpose:
      'Kod pokoju i Twoje miejsce w trwającym meczu online, żeby odświeżenie strony nie wyrzuciło Cię z gry.',
    lifetime: 'do zamknięcia karty',
    setBy: 'Wersus',
    source: CODE,
  },

  /* ── Bezpieczeństwo ── */
  {
    names: ['authjs.csrf-token', '__Host-authjs.csrf-token'],
    mechanism: 'cookie',
    party: 'first',
    category: 'bezpieczenstwo',
    purpose:
      'Chroni logowanie i wylogowanie przed atakiem CSRF, czyli wysłaniem żądania w Twoim imieniu z innej strony.',
    lifetime: 'do zamknięcia przeglądarki',
    setBy: 'Logowanie (NextAuth)',
    httpOnly: true,
    source: { kind: 'library', evidence: [{ dependency: 'next-auth' }] },
  },
  {
    names: ['gg_gorkaapi_oidc'],
    mechanism: 'cookie',
    party: 'first',
    category: 'bezpieczenstwo',
    purpose:
      'Podpisany stan jednego logowania szkolnym kontem (parametry state i PKCE). Wysyłany tylko do adresów logowania GorkaAPI i kasowany po powrocie.',
    lifetime: 'najwyżej 30 minut',
    setBy: 'Logowanie przez GorkaAPI',
    httpOnly: true,
    source: CODE,
    evidence: [{ file: 'lib/gorkaapi/flowCookie.ts', includes: '30 * 60_000' }],
  },
  {
    names: ['gg_did'],
    mechanism: 'cookie',
    party: 'first',
    category: 'bezpieczenstwo',
    purpose:
      'Losowy identyfikator przeglądarki, tylko do ochrony przed botami i multikontami: pozwala moderatorom zauważyć, że kilka kont gra z tej samej przeglądarki. Nie zawiera danych o Tobie, a w bazie trzymamy tylko jego skrót.',
    lifetime: '400 dni',
    setBy: 'Serwer, przy pierwszej wizycie',
    httpOnly: true,
    source: CODE,
    evidence: [{ file: 'proxy.ts', includes: '400 * 86_400' }],
  },

  /* ── Funkcjonalne ── */
  {
    names: [THEME_STORAGE_KEY],
    mechanism: 'localStorage',
    party: 'first',
    category: 'funkcjonalne',
    purpose: 'Wybrany motyw: jasny, ciemny albo taki jak w systemie.',
    lifetime: UNTIL_CLEARED,
    setBy: 'Ustawienia, Motyw',
    source: CODE,
  },
  {
    names: [A11Y_STORAGE_KEY],
    mechanism: 'localStorage',
    party: 'first',
    category: 'funkcjonalne',
    purpose:
      'Ustawienia dostępności: mniej ruchu, wysoki kontrast, wyprostowany układ, podkreślone linki i powiększenie.',
    lifetime: UNTIL_CLEARED,
    setBy: 'Ustawienia i /dostepnosc',
    source: CODE,
  },
  {
    names: [LOW_TIME_FX_KEY],
    mechanism: 'localStorage',
    party: 'first',
    category: 'funkcjonalne',
    purpose: 'Przełącznik „Efekt kończącego się czasu”: czy pokazywać czerwoną winietę i drżenie w ostatnich sekundach rundy.',
    lifetime: UNTIL_CLEARED,
    setBy: 'Ustawienia, Efekt kończącego się czasu',
    source: CODE,
  },
  {
    names: ['soloGameSettings'],
    mechanism: 'localStorage',
    party: 'first',
    category: 'funkcjonalne',
    purpose: 'Ostatnio wybrane ustawienia gry solo, żeby nie klikać ich od nowa przy każdej partii.',
    lifetime: UNTIL_CLEARED,
    setBy: 'Gra solo, ustawienia partii',
    source: CODE,
  },
  {
    names: [REFERRAL_STORAGE_KEY],
    mechanism: 'localStorage',
    party: 'first',
    category: 'funkcjonalne',
    purpose:
      'Kod zaproszenia z linku od znajomego, żeby zaproszenie się zaliczyło, nawet jeśli konto założysz kilka dni później. Przy zakładaniu konta trafia do nas, potem jest kasowany.',
    lifetime: `${days(REFERRAL_TTL_DAYS)} albo do założenia konta`,
    setBy: 'Link polecający',
    source: CODE,
  },
  {
    names: ['gg_gorkaapi_ref'],
    mechanism: 'cookie',
    party: 'first',
    category: 'funkcjonalne',
    purpose:
      'Ten sam kod zaproszenia, przeniesiony przez zakładanie konta w GorkaAPI. Wysyłany tylko do adresów logowania GorkaAPI i kasowany po powrocie.',
    lifetime: 'najwyżej 1 godzina',
    setBy: 'Logowanie przez GorkaAPI z linku polecającego',
    httpOnly: true,
    source: CODE,
    evidence: [{ file: 'app/api/auth/gorkaapi/_shared/referral.ts', includes: 'REFERRAL_MAX_AGE_S = 60 * 60' }],
  },
  {
    names: [LINK_BANNER_DISMISS_KEY],
    mechanism: 'localStorage',
    party: 'first',
    category: 'funkcjonalne',
    purpose: 'Kliknięte „Nie teraz” na banerze „Połącz z GorkaAPI”, żeby nie pokazywał się przy każdym wejściu.',
    lifetime: days(LINK_BANNER_DISMISS_DAYS),
    setBy: 'Baner „Połącz z GorkaAPI”',
    source: CODE,
  },
  {
    names: [MASCOT_PREF_KEY],
    mechanism: 'localStorage',
    party: 'first',
    category: 'funkcjonalne',
    purpose: 'Czy maskotka Gorek ma się pokazywać: zawsze, po cichu albo wcale.',
    lifetime: UNTIL_CLEARED,
    setBy: 'Maskotka Gorek',
    source: CODE,
  },
  {
    names: [MASCOT_SEEN_KEY],
    mechanism: 'localStorage',
    party: 'first',
    category: 'funkcjonalne',
    purpose: 'Czy powitanie maskotki było już pokazane.',
    lifetime: UNTIL_CLEARED,
    setBy: 'Maskotka Gorek',
    source: CODE,
  },
  {
    names: ['gg_daily_seen'],
    mechanism: 'localStorage',
    party: 'first',
    category: 'funkcjonalne',
    purpose: 'Dzień, w którym ostatnio widziałeś karty z ogłoszeniami, żeby pokazywały się raz na dobę.',
    lifetime: UNTIL_CLEARED,
    setBy: 'Ogłoszenia na ekranie głównym',
    source: CODE,
  },
  {
    names: ['gg_daily_muted_for'],
    mechanism: 'localStorage',
    party: 'first',
    category: 'funkcjonalne',
    purpose: 'Skrót treści ogłoszeń, które wyciszyłeś, żeby wróciły dopiero przy następnej aktualizacji.',
    lifetime: UNTIL_CLEARED,
    setBy: 'Ogłoszenia na ekranie głównym',
    source: CODE,
  },
  {
    names: ['uploadConsent'],
    mechanism: 'localStorage',
    party: 'first',
    category: 'funkcjonalne',
    purpose: 'Potwierdzenie zasad przesyłania zdjęć, żeby nie pokazywać ich przy każdym przesyłaniu.',
    lifetime: UNTIL_CLEARED,
    setBy: 'Przesyłanie awatara, banera i lokacji',
    source: CODE,
  },
  {
    names: ['verifyBannerDismissed'],
    mechanism: 'sessionStorage',
    party: 'first',
    category: 'funkcjonalne',
    purpose: 'Zamknięty baner z przypomnieniem o potwierdzeniu adresu e-mail.',
    lifetime: 'do zamknięcia karty',
    setBy: 'Baner potwierdzenia e-maila',
    source: CODE,
  },

  /* ── Reklamowe ── */
  {
    names: ['__gads', '__gpi', '__eoi'],
    mechanism: 'cookie',
    party: 'third',
    category: 'reklamowe',
    purpose:
      'Zapisywane w naszej domenie przez skrypt Google AdSense: ograniczają liczbę powtórzeń tej samej reklamy, liczą wyświetlenia i pomagają wykrywać oszustwa reklamowe. Nie służą do dobierania reklam pod Ciebie.',
    lifetime: 'do 13 miesięcy (ustala Google)',
    setBy: 'Google AdSense',
    condition: ADSENSE_CONDITION,
    source: { kind: 'library', evidence: ADSENSE_EVIDENCE },
  },
  {
    names: ['IDE', 'test_cookie'],
    mechanism: 'cookie',
    party: 'third',
    category: 'reklamowe',
    purpose:
      'Zapisywane w domenie doubleclick.net, należącej do Google: to samo co wyżej, po stronie serwerów reklamowych Google.',
    lifetime: 'od 15 minut do 13 miesięcy (ustala Google)',
    setBy: 'Google AdSense',
    condition: ADSENSE_CONDITION,
    source: { kind: 'library', evidence: ADSENSE_EVIDENCE },
  },
]

/** Every exact key name the registry knows, for the checker. */
export function registryKeyNames(): string[] {
  return STORAGE_ENTRIES.flatMap((e) => [...e.names])
}

/* ── (b) Personal data ──────────────────────────────────────────────────── */

export type LegalBasis = 'umowa' | 'interes' | 'zgoda'

export const LEGAL_BASES: Readonly<Record<LegalBasis, { article: string; label: string }>> = {
  umowa: {
    article: 'art. 6 ust. 1 lit. b RODO',
    label: 'wykonanie umowy, czyli prowadzenie gry według regulaminu, który akceptujesz, zakładając konto',
  },
  interes: {
    article: 'art. 6 ust. 1 lit. f RODO',
    label: 'prawnie uzasadniony interes: uczciwa gra, bezpieczeństwo serwisu i odpowiadanie na zgłoszenia',
  },
  zgoda: {
    article: 'art. 6 ust. 1 lit. a RODO',
    label: 'zgoda, którą możesz w każdej chwili wycofać',
  },
}

export interface DataCategory {
  id: string
  title: string
  /** What exactly is stored. */
  data: string
  purpose: string
  basis: readonly LegalBasis[]
  retention: string
  /** Who can see it. */
  visibleTo: string
  /** Facts in the copy the checker verifies against the code. */
  evidence?: readonly Evidence[]
}

export const DATA_CATEGORIES: readonly DataCategory[] = [
  {
    id: 'konto',
    title: 'Konto',
    data:
      'Nazwa użytkownika, nazwa wyświetlana, adres e-mail, data założenia, rola (gracz, moderator, administrator), opcjonalne bio, nicki z Instagrama i Discorda, jeśli je wpiszesz, awatar i baner. Przy starych kontach z hasłem: skrót hasła (bcrypt), nigdy samo hasło. Przez kilka minut lub godzin: kody potwierdzające e-mail i link do zmiany hasła.',
    purpose: 'Prowadzenie konta, logowanie, odzyskiwanie dostępu i pokazywanie profilu.',
    basis: ['umowa'],
    retention: 'Do usunięcia konta. Kody i linki wygasają same.',
    visibleTo:
      'Wszyscy: nazwa, nazwa wyświetlana, awatar, baner, bio, nicki, data dołączenia i rola. Adres e-mail: tylko Ty i administratorzy.',
  },
  {
    id: 'gorkaapi',
    title: 'Szkolne konto (GorkaAPI)',
    data:
      'Identyfikator konta szkolnego, login i nazwa z GorkaAPI, szkolny adres e-mail, klasa, rola (uczeń lub nauczyciel), informacja o ukończeniu szkoły, data połączenia i ostatniego logowania. Odświeżane przy każdym logowaniu.',
    purpose: 'Logowanie szkolnym kontem i potwierdzenie, że konto należy do kogoś ze szkoły.',
    basis: ['umowa'],
    retention: 'Do odłączenia GorkaAPI w profilu albo usunięcia konta.',
    visibleTo: 'Na profilu widać tylko, że konto jest połączone. Resztę widzą administratorzy.',
  },
  {
    id: 'gra',
    title: 'Wyniki gier',
    data:
      'Każda gra solo (tryb, modyfikatory, wynik, nagrody) i każda runda: panorama, Twój punkt na mapie, piętro, wynik, odległość, czas odpowiedzi podany przez przeglądarkę i zmierzony przez serwer. Do tego łączny wynik, poziom, XP, liczba gier, seria dni, czas gry, zadania, zagadka dnia i mecze z botami.',
    purpose: 'Liczenie wyników i nagród, ranking, statystyki na profilu.',
    basis: ['umowa'],
    retention: 'Do usunięcia konta.',
    visibleTo:
      'Wszyscy: wynik, poziom, liczba gier, seria i statystyki na profilu i w rankingu. Szczegóły rund: Ty i administratorzy.',
  },
  {
    id: 'gosc',
    title: 'Gra bez konta',
    data:
      'Losowy klucz sesji, lista panoram w partii i numer rundy. Żadnych danych o Tobie: ani nazwy, ani adresu IP.',
    purpose: 'Żeby partia gościa działała i nie dało się zgadywać dwa razy w tej samej rundzie.',
    basis: ['interes'],
    retention: 'Nie kasujemy ich automatycznie, ale nie da się ich z nikim powiązać.',
    visibleTo: 'Nikt poza administratorami bazy.',
  },
  {
    id: 'wersus',
    title: 'Wersus, pojedynki i zaproszenia',
    data:
      'Wygrane, serie i wyniki w każdym trybie online. Pokój meczu (nazwa, ustawienia, gracze) istnieje w bazie tylko na czas gry. Wyzwanie na pojedynek i zaproszenie do pokoju żyją w pamięci serwera przez 30 sekund; jeśli jesteś offline, dostajesz zwykłe powiadomienie.',
    purpose: 'Rozgrywki online, wyzwania i zaproszenia od znajomych.',
    basis: ['umowa'],
    retention: 'Statystyki do usunięcia konta. Pokój znika po meczu, wyzwanie po 30 sekundach.',
    visibleTo: 'Statystyki: wszyscy na profilu. W pokoju gracze widzą swoje nazwy, wygląd i wyniki.',
  },
  {
    id: 'karnet',
    title: 'Karnet sezonowy',
    data:
      'Punkty karnetu w bieżącym sezonie, odebrane nagrody, punkty zdobyte dla klasy, a na koniec sezonu wpis w archiwum rankingu (nazwa wyświetlana, poziom i wynik z tego dnia).',
    purpose: 'Nagrody karnetu, ranking sezonu i ranking klas.',
    basis: ['umowa'],
    retention: 'Punkty karnetu liczą się od zera w każdym sezonie. Archiwum sezonów i odebrane nagrody zostają do usunięcia konta.',
    visibleTo: 'Ranking sezonu i jego archiwum: wszyscy.',
  },
  {
    id: 'sklep',
    title: 'Sklep i ekwipunek',
    data:
      'Monety i gemy, kupione i otrzymane przedmioty z datami, założone kosmetyki, lista życzeń, prezenty (od kogo i dla kogo), otwarte skrzynki, darmowe przedmioty dnia, wykorzystane kody, aktywne boostery i nagrody za obejrzane reklamy (rodzaj, próg, godzina).',
    purpose: 'Prowadzenie waluty w grze, ekwipunku, prezentów i limitów nagród.',
    basis: ['umowa'],
    retention: 'Do usunięcia konta.',
    visibleTo:
      'Wszyscy: kosmetyki, które masz na sobie, a na profilu także kolekcja i lista życzeń (żeby znajomi mogli dać prezent). Historię zakupów widzisz Ty i administratorzy.',
  },
  {
    id: 'znajomi',
    title: 'Znajomi i blokady',
    data:
      'Wysłane i otrzymane zaproszenia do znajomych, lista znajomych i blokady (kto kogo zablokował). Przez dobę serwer pamięta też Twoich ostatnich współgraczy, żeby podsuwać propozycje znajomych.',
    purpose: 'Lista znajomych, propozycje, blokowanie i zaproszenia do gry.',
    basis: ['umowa'],
    retention: 'Do usunięcia znajomości, zdjęcia blokady albo usunięcia konta. Lista ostatnich współgraczy tylko w pamięci, do 24 godzin.',
    visibleTo:
      'Znajomi: Ty i oni, a oglądający Twój profil widzą wspólnych znajomych. Blokady: tylko Ty i administratorzy, zablokowana osoba się o nich nie dowie.',
  },
  {
    id: 'obecnosc',
    title: 'Status online',
    data:
      'Status (online, w lobby, w grze) liczony na bieżąco w pamięci serwera, czas ostatniej aktywności zapisany w bazie oraz dwa Twoje ustawienia: „Pokazuj, że jestem online” i „Kto może mnie zapraszać” (wszyscy, znajomi albo nikt).',
    purpose: 'Lista graczy online, wyzwania na pojedynek i zaproszenia do pokoju.',
    basis: ['umowa'],
    retention:
      'Status znika kilka sekund po rozłączeniu. Czas ostatniej aktywności jest nadpisywany, ustawienia zostają, dopóki ich nie zmienisz.',
    visibleTo:
      'Zalogowani gracze widzą Twój status, chyba że wyłączysz „Pokazuj, że jestem online”: wtedy wyglądasz na offline dla wszystkich, także dla znajomych. Osoby zablokowane nie widzą go nigdy.',
  },
  {
    id: 'czat',
    title: 'Czat w wersusie',
    data: `Wiadomości, naklejki i reakcje w pokoju, tylko w pamięci serwera: ostatnie ${CHAT_HISTORY_MAX} linii na pokój, żeby gracz, który wraca do pokoju, widział rozmowę. Zgłoszenie wiadomości zapisuje w bazie zgłoszoną linię i dwie poprzednie, żeby moderator widział kontekst.`,
    purpose: 'Rozmowa w pokoju i moderacja czatu.',
    basis: ['umowa', 'interes'],
    retention:
      'Czat znika razem z pokojem. Zgłoszenia zostają w historii moderacji i nie są kasowane automatycznie.',
    visibleTo: 'Czat: gracze w pokoju (bez osób, które się wzajemnie zablokowały). Zgłoszenia: moderatorzy.',
    evidence: [{ file: 'lib/versusChat.ts', includes: 'CHAT_HISTORY_MAX = 30' }],
  },
  {
    id: 'kontakt',
    title: 'Wiadomości przez formularz kontaktowy',
    data:
      'Kategoria, temat, treść wiadomości i odpowiedzi. Gdy piszesz bez konta: imię i adres e-mail, które podasz.',
    purpose: 'Odpowiedź na pytanie, pomoc z kontem, zgłoszenia błędów i graczy.',
    basis: ['umowa', 'interes'],
    retention: 'Nie kasujemy ich automatycznie. Na Twoją prośbę usuwamy wątek.',
    visibleTo: 'Ty oraz administratorzy i moderatorzy.',
  },
  {
    id: 'odznaki',
    title: 'Odznaki',
    data:
      'Odznaki wyliczane z gry (seria, poziom, wersus, konto szkolne) nie są nigdzie zapisywane. Odznaki przyznane przez administrację (współtwórca, moderator, łowca bugów) zapisują, kto i kiedy je przyznał, oraz krótki powód.',
    purpose: 'Wyróżnienia na profilu.',
    basis: ['umowa'],
    retention: 'Do odebrania odznaki przez administrację albo usunięcia konta.',
    visibleTo: 'Wszyscy: odznaki i data przyznania na profilu. Powód: Ty i administratorzy. Kto przyznał: administratorzy.',
    evidence: [{ file: 'lib/badgesServer.ts', includes: 'reason: withReasons && row?.reason' }],
  },
  {
    id: 'polecenia',
    title: 'Polecenia',
    data:
      'Kto Cię zaprosił, czy zaproszenie się zaliczyło (10 gier albo godzina gry) i czy nagrody zostały wypłacone. Twoim kodem polecającym jest nazwa użytkownika.',
    purpose: 'Nagrody za zaproszenie znajomego i zaproszenie do znajomych dla osoby, która Cię poleciła.',
    basis: ['umowa'],
    retention: 'Do usunięcia konta.',
    visibleTo: 'Ty i osoba, która Cię zaprosiła (widzi Cię na swojej liście poleconych).',
  },
  {
    id: 'powiadomienia',
    title: 'Powiadomienia',
    data: 'Treść, link, gracz, którego dotyczą (na przykład zaproszenie do znajomych albo prezent), i to, czy je przeczytałeś.',
    purpose: 'Informowanie Cię o tym, co się wydarzyło, gdy nie było Cię w grze.',
    basis: ['umowa'],
    retention: 'Do wyczyszczenia w panelu powiadomień („Wyczyść wszystkie”) albo usunięcia konta.',
    visibleTo: 'Tylko Ty.',
  },
  {
    id: 'antybot',
    title: 'Ochrona przed botami i multikontami',
    data:
      'Skróty HMAC adresu IP i identyfikatora przeglądarki z pliku cookie gg_did (samych wartości nie zapisujemy), czas odpowiedzi zmierzony przez serwer, flagi podejrzeń i decyzje moderatorów o kontach powiązanych.',
    purpose:
      'Wykrywanie botów i kont tej samej osoby. Nic tu nie blokuje automatycznie: każdą sprawę ocenia moderator.',
    basis: ['interes'],
    retention:
      'Skróty: 90 dni od ostatniego użycia, potem kasowane automatycznie. Flagi i decyzje moderatorów: do usunięcia konta.',
    visibleTo: 'Moderatorzy i administratorzy.',
    evidence: [
      { file: 'lib/accountSignals.ts', includes: 'RETENTION_MS = 90 * 86_400_000' },
      { file: 'lib/accountSignals.ts', includes: 'createHmac' },
    ],
  },
  {
    id: 'moderacja',
    title: 'Zgłoszenia i moderacja',
    data:
      'Zgłoszenia graczy (kto, kogo, powód, szczegóły, status, kto rozpatrzył), ostrzeżenia, wyciszenie czatu z datą końca, blokada konta i jej powód.',
    purpose: 'Pilnowanie regulaminu i rozpatrywanie odwołań.',
    basis: ['interes'],
    retention: 'Nie kasujemy ich automatycznie: historia pomaga ocenić kolejne zgłoszenia.',
    visibleTo: 'Moderatorzy i administratorzy. Powód blokady widzisz Ty.',
  },
  {
    id: 'ustawienia-gry',
    title: 'Ustawienia gry na koncie',
    data:
      'Przełącznik „Power-upy w grach online” oraz to, co masz założone (ramka, motyw, tytuł, czcionka, styl nicku, pinezka) i co przypiąłeś do profilu.',
    purpose: 'Żeby gra zachowywała się tak, jak ustawiłeś, na każdym urządzeniu.',
    basis: ['umowa'],
    retention: 'Do zmiany ustawienia albo usunięcia konta.',
    visibleTo:
      'Wygląd: wszyscy. Ustawienie power-upów: tylko Ty; w pokoju inni widzą jedynie, że ktoś użył power-upa.',
  },
  {
    id: 'klasy',
    title: 'Klasy',
    data: 'Wybrana klasa, data dołączenia, data akceptacji zakazu botowania, punkty zdobyte dla klasy w sezonie i odebrane nagrody klasy.',
    purpose: 'Ranking klas i nagrody dla klasy.',
    basis: ['umowa'],
    retention: 'Do zmiany klasy albo usunięcia konta. Za botowanie punkty dla klasy są odbierane.',
    visibleTo: 'Wszyscy: klasa i jej ranking.',
  },
  {
    id: 'tresci',
    title: 'Przesłane zdjęcia',
    data: 'Awatar, baner profilu i panoramy przesłane jako nowe lokacje, wraz z informacją, kto je przesłał.',
    purpose: 'Profil i nowe miejsca w grze. Każda przesłana lokacja przechodzi przez moderatora.',
    basis: ['umowa'],
    retention: 'Awatar i baner do zmiany albo usunięcia konta. Panoramy do usunięcia przez moderację.',
    visibleTo: 'Awatar i baner: wszyscy. Panorama: gracze, gdy moderator ją zaakceptuje.',
  },
  {
    id: 'discord',
    title: 'Połączenie z Discordem (jeśli je włączysz)',
    data: 'Identyfikator i nazwa konta Discord, po połączeniu konta przez bota Gorek na szkolnym serwerze.',
    purpose: 'Karta gracza i rankingi pokazywane przez bota na Discordzie.',
    basis: ['umowa'],
    retention: 'Do odłączenia albo usunięcia konta.',
    visibleTo: 'Osoby na szkolnym serwerze Discord, gdy ktoś wywoła Twoją kartę gracza.',
  },
  {
    id: 'techniczne',
    title: 'Dane techniczne',
    data:
      'Adres IP w pamięci serwera, do limitów prób logowania i wysyłania formularzy, oraz techniczne logi błędów u dostawcy hostingu.',
    purpose: 'Ochrona przed zgadywaniem haseł i spamem, naprawianie błędów.',
    basis: ['interes'],
    retention: 'Limity: kilkanaście minut, tylko w pamięci. Logi: tak długo, jak trzyma je dostawca hostingu.',
    visibleTo: 'Administratorzy techniczni.',
  },
]

/* ── (c) Processors and third parties ───────────────────────────────────── */

export interface Processor {
  id: string
  name: string
  /** What they do for the game. */
  role: string
  /** What they receive. */
  data: string
  /** When they are involved at all. */
  when: string
  /** Their own privacy policy. */
  policy?: { href: string; label: string }
  evidence: readonly Evidence[]
}

export const PROCESSORS: readonly Processor[] = [
  {
    id: 'railway',
    name: 'Railway (hosting)',
    role: 'Serwery, na których działa gra, i baza danych ze wszystkimi kontami i wynikami.',
    data: 'Wszystko, co opisujemy w danych powyżej, plus techniczne logi serwera.',
    when:
      'Zawsze. Railway to firma z USA; jeśli serwer stoi poza Europejskim Obszarem Gospodarczym, przekazanie danych opiera się na standardowych klauzulach umownych z umowy powierzenia Railway.',
    policy: { href: 'https://railway.com/legal/privacy', label: 'polityka prywatności Railway' },
    evidence: [{ file: 'railway.json' }],
  },
  {
    id: 'r2',
    name: 'Cloudflare R2 (przechowywanie zdjęć)',
    role: 'Przechowuje i podaje awatary, banery i przesłane panoramy.',
    data: 'Same pliki zdjęć. Twoja przeglądarka pobiera je z serwerów Cloudflare, więc Cloudflare widzi jej adres IP.',
    when: 'Gdy przesyłasz zdjęcie albo oglądasz cudzy awatar, baner lub przesłaną panoramę.',
    policy: { href: 'https://www.cloudflare.com/privacypolicy/', label: 'polityka prywatności Cloudflare' },
    evidence: [{ file: 'lib/s3.ts', includes: 'r2.cloudflarestorage.com' }],
  },
  {
    id: 'turnstile',
    name: 'Cloudflare Turnstile (weryfikacja „nie jestem botem”)',
    role: 'Sprawdza, czy formularz wysyła człowiek.',
    data: 'Adres IP i sygnały przeglądarki potrzebne do weryfikacji. Działa w osobnej ramce Cloudflare; my nie zapisujemy dla niego żadnego pliku cookie.',
    when: 'Tylko w formularzu kontaktowym wysyłanym bez konta (i przy klasycznej rejestracji, jeśli administrator ją włączy).',
    policy: { href: 'https://www.cloudflare.com/turnstile-privacy-policy/', label: 'polityka prywatności Turnstile' },
    evidence: [
      { file: 'lib/turnstile.ts', includes: 'challenges.cloudflare.com/turnstile' },
      { file: 'app/(app)/contact/ContactClient.tsx', includes: '@marsidev/react-turnstile' },
    ],
  },
  {
    id: 'resend',
    name: 'Resend (wysyłka e-maili)',
    role: 'Wysyła e-maile z kodem potwierdzającym, linkiem do zmiany hasła i odpowiedziami administracji.',
    data: 'Adres e-mail odbiorcy i treść wiadomości.',
    when: 'Tylko gdy wysyłamy Ci e-mail.',
    policy: { href: 'https://resend.com/legal/privacy-policy', label: 'polityka prywatności Resend' },
    evidence: [{ file: 'lib/email.ts', includes: 'api.resend.com' }],
  },
  {
    id: 'google-fonts-email',
    name: 'Google Fonts (tylko w e-mailach)',
    role: 'Czcionki w szablonie e-maili. Strona gry ładuje wszystkie czcionki z naszego serwera i nie łączy się z Google Fonts.',
    data: 'Gdy otworzysz nasz e-mail, Twój program pocztowy może pobrać czcionkę z serwerów Google i wtedy Google widzi jego adres IP.',
    when: 'Tylko przy otwieraniu e-maila od nas, i tylko jeśli program pocztowy pobiera czcionki.',
    policy: { href: 'https://policies.google.com/privacy', label: 'polityka prywatności Google' },
    evidence: [
      { file: 'lib/email.ts', includes: 'fonts.googleapis.com' },
      { file: 'app/layout.tsx', includes: "from 'next/font/google'" },
    ],
  },
  {
    id: 'adsense',
    name: 'Google AdSense (reklamy)',
    role: 'Wyświetla reklamy niespersonalizowane w kilku miejscach poza rozgrywką.',
    data: 'Adres IP, informacje o przeglądarce i adres strony, na której jest reklama. Pliki cookie tylko po kliknięciu „Akceptuj”.',
    when:
      'Tylko gdy w danej wersji serwisu włączone jest choć jedno miejsce reklamowe. Bez tego skrypt Google w ogóle się nie ładuje.',
    policy: { href: 'https://policies.google.com/technologies/ads', label: 'jak Google używa danych w reklamach' },
    evidence: [...ADSENSE_EVIDENCE, { file: 'components/ads/AdBanner.tsx', includes: 'requestNonPersonalizedAds = 1' }],
  },
  {
    id: 'gorkaapi',
    name: 'GorkaAPI (logowanie szkolnym kontem)',
    role: 'Szkolny serwis kont, przez który się logujesz i zakładasz nowe konto.',
    data:
      'Hasło do konta szkolnego wpisujesz tylko w GorkaAPI, nigdy u nas. My dostajemy z powrotem identyfikator konta, login, nazwę, szkolny e-mail, klasę i rolę.',
    when: 'Przy logowaniu, zakładaniu konta i łączeniu starego konta ze szkolnym.',
    evidence: [
      { file: 'lib/gorkaapi/config.ts', includes: 'GORKAAPI_ISSUER' },
      { file: 'lib/gorkaapi/flowCookie.ts' },
    ],
  },
  {
    id: 'discord',
    name: 'Discord (bot Gorek)',
    role: 'Bot na szkolnym serwerze Discord pokazuje rankingi i karty graczy.',
    data: 'Publiczne dane z rankingu i profilu oraz, jeśli połączysz konta, identyfikator Twojego konta Discord.',
    when: 'Gdy ktoś na serwerze Discord wywoła ranking albo kartę gracza, i gdy łączysz konto Discord.',
    policy: { href: 'https://discord.com/privacy', label: 'polityka prywatności Discorda' },
    evidence: [{ file: 'lib/botAuth.ts' }, { file: 'lib/bot/linkRequests.ts' }],
  },
]

/* ── Ads, in words every page shares ────────────────────────────────────── */

/**
 * Where a display ad may appear: one line per AdSlot placement
 * (components/ads/AdSlot.tsx). The checker compares the keys with it.
 */
export const AD_PLACES: Readonly<Record<'landing' | 'leaderboard' | 'shop' | 'gameSummary' | 'publicProfile', string>> = {
  landing: 'strona startowa gorkaguesser.pl',
  leaderboard: 'ranking',
  shop: 'sklep',
  gameSummary: 'podsumowanie gry',
  publicProfile: 'publiczny profil gracza',
}

/** Where an ad never appears. */
export const AD_NEVER: readonly string[] = ['w trakcie rundy', 'w lobby', 'na mapie', 'na czacie']

/** The opt-in ads: nobody sees these without pressing a button for them. */
export const AD_REWARDED =
  'Reklamy z nagrodą oglądasz tylko wtedy, gdy samodzielnie naciśniesz przycisk: na stronie Zarabiaj i przy „Pomnóż nagrody ×1.5” po grze.'
