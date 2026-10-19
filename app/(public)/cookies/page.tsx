import type { Metadata } from 'next'
import CookiePreferences from '@/components/CookiePreferences'
import {
  LegalItem,
  LegalList,
  LegalP,
  LegalShell,
  LegalTerm,
  LegalWarning,
  type LegalSection,
} from '../_shared/LegalShell'

const LINK =
  'font-bold text-[var(--gg-link)] underline decoration-dashed underline-offset-2 hover:text-[var(--gg-pink)]'

export const metadata: Metadata = {
  title: 'Polityka cookies',
  description:
    'Pełna lista plików cookie i danych zapisywanych przez GórkaGuesser w Twojej przeglądarce, wraz z celem i czasem przechowywania.',
  alternates: { canonical: '/cookies' },
}

interface StorageEntry {
  name: string
  purpose: string
  life: string
}

/**
 * One row per thing we write to the reader's browser.
 *
 * Deliberately a list of cards rather than a `<table>`: the rows are three
 * short fields, and a table this narrow forces a horizontal scrollbar on a
 * phone, which is the device most of the school reads this on.
 */
function StorageList({ entries }: { entries: StorageEntry[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
      {entries.map((e) => (
        <li
          key={e.name}
          className="border-[3px] border-dashed border-[var(--gg-sketch)] px-3.5 py-2.5"
        >
          <p className="m-0 font-mono text-[11px] font-bold tracking-[0.5px] text-[var(--gg-ink)]">{e.name}</p>
          <p className="m-0 mt-1 font-ui text-[13px] leading-[1.5] text-[var(--gg-muted)]">{e.purpose}</p>
          <p className="m-0 mt-1.5 font-mono text-[9px] uppercase tracking-[1.5px] text-[var(--gg-meta)]">
            Czas przechowywania: {e.life}
          </p>
        </li>
      ))}
    </ul>
  )
}

const NECESSARY: StorageEntry[] = [
  {
    name: 'authjs.session-token / __Secure-authjs.session-token',
    purpose:
      'Utrzymuje Twoje zalogowanie. Bez niego każde przejście na inną podstronę wymagałoby ponownego podania hasła.',
    life: 'do wylogowania lub wygaśnięcia sesji',
  },
  {
    name: 'authjs.csrf-token',
    purpose:
      'Chroni formularze logowania i wylogowania przed atakiem CSRF, czyli wysłaniem żądania w Twoim imieniu z innej strony.',
    life: 'sesja przeglądarki',
  },
  {
    name: 'authjs.callback-url',
    purpose: 'Pamięta, na którą stronę wrócić po zalogowaniu.',
    life: 'sesja przeglądarki',
  },
  {
    name: 'gg_gorkaapi_oidc',
    purpose:
      'Krótkotrwały stan logowania przez GorkaAPI (parametry state i PKCE). Kasowany natychmiast po powrocie z serwera logowania.',
    life: 'kilka minut',
  },
  {
    name: 'gg_did',
    purpose:
      'Losowy identyfikator przeglądarki, służący wyłącznie ochronie przed oszustwami: pozwala moderatorom zauważyć, że kilka kont gra z tej samej przeglądarki. Nie zawiera żadnych danych o Tobie, a w bazie przechowujemy tylko jego skrót.',
    life: '400 dni',
  },
  {
    name: 'cf_clearance, __cf_bm (Cloudflare Turnstile)',
    purpose:
      'Ustawiane przez Cloudflare przy weryfikacji „nie jestem botem” w formularzu rejestracji. Bez nich nie da się założyć konta.',
    life: 'do 30 dni (ustala Cloudflare)',
  },
]

const BROWSER_STORAGE: StorageEntry[] = [
  {
    name: 'gdpr_consent (localStorage)',
    purpose: 'Twoja decyzja z banera cookie: „wszystkie” albo „tylko niezbędne”.',
    life: 'do wyczyszczenia danych przeglądarki',
  },
  {
    name: 'gg_a11y (localStorage)',
    purpose:
      'Ustawienia dostępności: mniej ruchu, wyższy kontrast, wyprostowany układ, podkreślone linki, powiększenie.',
    life: 'do wyczyszczenia danych przeglądarki',
  },
  {
    name: 'gg-theme (localStorage)',
    purpose: 'Wybrany motyw: jasny lub ciemny.',
    life: 'do wyczyszczenia danych przeglądarki',
  },
  {
    name: 'soloGameSettings (localStorage)',
    purpose: 'Ostatnio wybrane ustawienia gry solo, żeby nie klikać ich od nowa przy każdej partii.',
    life: 'do wyczyszczenia danych przeglądarki',
  },
  {
    name: 'gg-mascot, gg-mascot-seen (localStorage)',
    purpose: 'Czy maskotka ma się pokazywać i czy jej powitanie było już wyświetlone.',
    life: 'do wyczyszczenia danych przeglądarki',
  },
  {
    name: 'gg_daily_seen, gg_daily_muted_for (localStorage)',
    purpose: 'Kiedy ostatnio widziałeś okno z nowościami i czy poprosiłeś o jego wyciszenie.',
    life: 'do wyczyszczenia danych przeglądarki',
  },
  {
    name: 'uploadConsent (localStorage)',
    purpose: 'Potwierdzenie zasad przesyłania zdjęć, żeby nie pokazywać ich przy każdym uploadzie.',
    life: 'do wyczyszczenia danych przeglądarki',
  },
  {
    name: 'gg-gorkaapi:result (localStorage)',
    purpose:
      'Przekazuje wynik logowania przez GorkaAPI z okna logowania do karty, z której je otworzyłeś. Kasowany po odczytaniu.',
    life: 'kilka sekund',
  },
  {
    name: 'gg-versus-seat (sessionStorage)',
    purpose: 'Twoje miejsce w trwającym pojedynku 1v1, żeby odświeżenie strony nie wyrzuciło Cię z gry.',
    life: 'do zamknięcia karty',
  },
  {
    name: 'verifyBannerDismissed (sessionStorage)',
    purpose: 'Zamknięty baner z przypomnieniem o potwierdzeniu adresu e-mail.',
    life: 'do zamknięcia karty',
  },
]

const ADS: StorageEntry[] = [
  {
    name: 'Google AdSense (m.in. __gads, __gpi, IDE, DSID)',
    purpose:
      'Wyświetlanie reklam, ograniczanie liczby powtórzeń tej samej reklamy i, po Twojej zgodzie, personalizacja na podstawie wizyt w tej i innych witrynach.',
    life: 'od kilku miesięcy do 2 lat (ustala Google)',
  },
  {
    name: 'Google Consent Mode (sygnały zgody)',
    purpose:
      'Przekazuje do Google Twoją decyzję z banera. Do czasu jej podjęcia wszystkie zgody są ustawione na „odmowa”, a reklamy są niespersonalizowane.',
    life: 'wysyłane przy każdym wczytaniu strony',
  },
]

const SECTIONS: LegalSection[] = [
  {
    id: 'czym-sa-cookies',
    title: 'Czym są pliki cookie',
    content: (
      <>
        <LegalP>
          Pliki cookie to małe pliki tekstowe zapisywane przez stronę w Twojej przeglądarce. Razem z nimi
          traktujemy tu <LegalTerm>localStorage</LegalTerm> i <LegalTerm>sessionStorage</LegalTerm>, czyli inne
          sposoby zapisywania danych w przeglądarce. Formalnie nie są to cookies, ale przepisy o zapisywaniu
          informacji na urządzeniu użytkownika obejmują je tak samo, więc opisujemy je razem.
        </LegalP>
        <LegalP>
          Poniżej znajdziesz wszystko, co GórkaGuesser zapisuje w Twojej przeglądarce. Lista jest kompletna:
          jeśli czegoś tu nie ma, to tego nie zapisujemy.
        </LegalP>
      </>
    ),
  },
  {
    id: 'niezbedne',
    title: 'Pliki niezbędne do działania',
    content: (
      <>
        <LegalP>
          Bez tych plików serwis nie działa: nie da się zalogować ani utrzymać sesji. Nie wymagają zgody i nie
          można ich wyłączyć w ustawieniach serwisu, ale możesz je zablokować w przeglądarce, godząc się na to,
          że logowanie przestanie działać.
        </LegalP>
        <StorageList entries={NECESSARY} />
      </>
    ),
  },
  {
    id: 'pamiec-przegladarki',
    title: 'Ustawienia zapisane w przeglądarce',
    content: (
      <>
        <LegalP>
          To Twoje własne wybory, zapisane wyłącznie lokalnie. Nie są wysyłane na nasz serwer ani do nikogo
          innego, a wyczyszczenie danych strony w przeglądarce kasuje je bez śladu.
        </LegalP>
        <StorageList entries={BROWSER_STORAGE} />
      </>
    ),
  },
  {
    id: 'reklamowe',
    title: 'Pliki reklamowe (Google AdSense)',
    content: (
      <>
        <LegalP>
          Serwis wyświetla reklamy Google AdSense, które utrzymują go przy życiu. Te pliki zapisywane są
          wyłącznie po Twojej zgodzie, a przed jej udzieleniem reklamy działają w trybie
          niespersonalizowanym.
        </LegalP>
        <StorageList entries={ADS} />
        <LegalP>
          Szczegóły znajdziesz w{' '}
          <a href="https://policies.google.com/technologies/cookies" target="_blank" rel="noopener noreferrer" className={LINK}>
            opisie plików cookie Google
          </a>{' '}
          oraz w{' '}
          <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className={LINK}>
            polityce prywatności Google
          </a>
          . Reklamami możesz zarządzać także w{' '}
          <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener noreferrer" className={LINK}>
            ustawieniach reklam Google
          </a>
          .
        </LegalP>
      </>
    ),
  },
  {
    id: 'zarzadzanie',
    title: 'Zarządzanie zgodą',
    content: (
      <>
        <LegalP>
          Zgodę możesz zmienić w każdej chwili, bez podawania powodu. Wybór zapisuje się od razu i obowiązuje
          na tym urządzeniu i w tej przeglądarce.
        </LegalP>
        <CookiePreferences />
      </>
    ),
  },
  {
    id: 'przegladarka',
    title: 'Blokowanie cookies w przeglądarce',
    content: (
      <>
        <LegalP>
          Niezależnie od ustawień serwisu każdą z tych rzeczy możesz zablokować lub skasować w samej
          przeglądarce:
        </LegalP>
        <LegalList>
          <LegalItem>
            <LegalTerm>Chrome:</LegalTerm> Ustawienia → Prywatność i bezpieczeństwo → Pliki cookie.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Firefox:</LegalTerm> Ustawienia → Prywatność i bezpieczeństwo → Ciasteczka i dane stron.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Safari:</LegalTerm> Ustawienia → Prywatność → Zarządzaj danymi witryn.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Edge:</LegalTerm> Ustawienia → Pliki cookie i uprawnienia witryn.
          </LegalItem>
        </LegalList>
        <LegalP>
          Zablokowanie plików niezbędnych uniemożliwi logowanie. Skasowanie ustawień zapisanych w przeglądarce
          cofnie motyw, ustawienia dostępności i preferencje gry do wartości domyślnych. Twoje konto, postęp i
          statystyki są przechowywane na serwerze i nie zmieni ich to w żaden sposób.
        </LegalP>
      </>
    ),
  },
  {
    id: 'zmiany',
    title: 'Zmiany w polityce',
    content: (
      <LegalP>
        Kiedy dołoży się nowy plik cookie albo nowe ustawienie zapisywane lokalnie, trafi ono na tę listę razem
        ze zmianą, która je wprowadza. Data ostatniej aktualizacji widnieje na górze strony.
      </LegalP>
    ),
  },
]

export default function CookiesPage() {
  return (
    <LegalShell
      title="Polityka cookies"
      updated="wrzesień 2026"
      intro="Wszystko, co zapisujemy w Twojej przeglądarce, po co i na jak długo."
      sections={SECTIONS}
      warning={
        <LegalWarning>
          Zgodę na reklamy spersonalizowane możesz cofnąć w każdej chwili w sekcji 5 powyżej.
        </LegalWarning>
      }
      footerLinks={[
        { href: '/privacy', label: 'Polityka prywatności' },
        { href: '/regulamin', label: 'Regulamin' },
        { href: '/terms', label: 'Warunki korzystania' },
        { href: '/dostepnosc', label: 'Deklaracja dostępności' },
      ]}
    />
  )
}
