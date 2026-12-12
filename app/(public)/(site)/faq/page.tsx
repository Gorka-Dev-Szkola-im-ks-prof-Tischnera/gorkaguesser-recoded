import Link from 'next/link'
import { sitePageMetadata } from '@/components/site/metadata'
import { MAX_ROUND_SCORE, ROUNDS_PER_GAME } from '@/lib/constants'
import { AD_NEVER, AD_PLACES } from '@/lib/legalRegistry'
import { MODE_ORDER } from '@/lib/versusModes'
import { Key } from '../../_shared/GameHotkeys'
import { ExternalLink, FaqItem, GUIDE_LINK, WARNING_LINK, guideFooterLinks } from '../../_shared/GuideParts'
import { LegalP, LegalShell, LegalWarning, type LegalSection } from '../../_shared/LegalShell'

/*
 * /faq: the questions players ask most, grouped, each one a native <details>
 * so every answer is in the HTML. Where an answer quotes a number or a list
 * (ad places, the online modes) it reads it from the module the game uses.
 */

export const metadata = sitePageMetadata({
  title: 'Najczęstsze pytania',
  description:
    'Odpowiedzi na pytania o GórkaGuessera: konto i szkolne logowanie, sezony, pieniądze i reklamy, dane, zgłaszanie błędów, granie na telefonie i ze znajomymi.',
  path: '/faq',
})

// From the submissions API (app/api/locations/submit/route.ts, a route that
// imports the database client): the size cap and how many may wait at once.
const UPLOAD_MAX_MB = 20
const UPLOAD_MAX_PENDING = 5

const AD_PLACE_LIST = Object.values(AD_PLACES)
const AD_NEVER_TEXT = AD_NEVER.join(', ').replace(/, ([^,]*)$/, ' ani $1')

function Group({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-2.5">{children}</div>
}

const SECTIONS: LegalSection[] = [
  {
    id: 'konto',
    title: 'Konto i logowanie',
    content: (
      <Group>
        <FaqItem q="Czy muszę mieć konto, żeby grać?">
          <LegalP>
            Nie. Bez konta zagrasz w{' '}
            <Link href="/guest-game" className={GUIDE_LINK}>
              grę dla gości
            </Link>{' '}
            ({ROUNDS_PER_GAME} rund na zwykłych zasadach) i pochodzisz po szkole w{' '}
            <Link href="/lern-map" className={GUIDE_LINK}>
              Eksploruj
            </Link>
            . Konto jest potrzebne do wszystkiego, co się zapisuje: XP, monet, karnetu sezonu, sklepu, Puzzli dnia,
            gry online, znajomych i wyników w rankingu.
          </LegalP>
        </FaqItem>
        <FaqItem q="Jak zalogować się szkolnym kontem?">
          <LegalP>
            Na{' '}
            <Link href="/login" className={GUIDE_LINK}>
              stronie logowania
            </Link>{' '}
            kliknij „Zaloguj szkolnym kontem”. Otworzy się GorkaAPI, szkolny system logowania, gdzie wpisujesz dane
            swojego szkolnego konta. GorkaAPI pokazuje własny ekran z nazwą aplikacji i konta, i nic nie trafia do gry,
            dopóki nie klikniesz tam przycisku. Na komputerze dzieje się to w małym okienku, a na telefonie w tej samej
            karcie, która potem sama wraca do gry.
          </LegalP>
          <LegalP>
            Pierwszy raz? Pod przyciskiem jest link „Pierwszy raz? Pokaż krok po kroku”, który otwiera poradnik
            GorkaAPI. Pierwsze logowanie szkolnym kontem od razu zakłada konto w grze, z nazwą i klasą ze szkolnego
            systemu.
          </LegalP>
        </FaqItem>
        <FaqItem q="Mam stare konto z hasłem. Co z nim?">
          <LegalP>
            Dalej działa. Na stronie logowania rozwiń „Mam stare konto GórkaGuesser” i zaloguj się jak dawniej. Gra
            zaproponuje Ci połączenie go ze szkolnym kontem, a w profilu jest do tego osobny przycisk. Połączenie
            robisz świadomie, po zalogowaniu: ten sam adres e-mail nie wystarczy, bo nie dowodzi, że stare konto jest
            Twoje. Nowe konta zakłada się już tylko przez szkolne logowanie.
          </LegalP>
        </FaqItem>
        <FaqItem q="Czy nowy sezon kasuje mój poziom?">
          <LegalP>
            Nie. Każdy sezon ma osobny{' '}
            <Link href="/level-rewards" className={GUIDE_LINK}>
              karnet
            </Link>{' '}
            i osobny ranking sezonu, więc na starcie sezonu punkty karnetu i miejsce w rankingu sezonu liczą się od
            nowa. Poziom, XP, monety, diamenty i przedmioty zostają.
          </LegalP>
        </FaqItem>
      </Group>
    ),
  },
  {
    id: 'pieniadze',
    title: 'Pieniądze i reklamy',
    content: (
      <Group>
        <FaqItem q="Czy gra jest darmowa?">
          <LegalP>
            Tak. GórkaGuesser nie ma płatnych kont ani płatnych trybów. Wszystko, co jest w grze, odblokowujesz
            graniem.
          </LegalP>
        </FaqItem>
        <FaqItem q="Czy w grze kupię coś za prawdziwe pieniądze?">
          <LegalP>
            Nie. Sklep przyjmuje tylko monety i diamenty, które zdobywasz w grze: za rundy, mecze online, codzienną
            skrzynkę, zadania, karnet i Puzzle dnia. Nie ma sposobu, żeby dokupić je za złotówki, a w sklepie nie ma
            niczego, co pomaga trafić na mapie. Wpłata na Patreonie to dobrowolne wsparcie kosztów serwera, a nie
            zakup w grze. Więcej o tym na stronie{' '}
            <Link href="/o-nas#pomoc" className={GUIDE_LINK}>
              O projekcie
            </Link>
            .
          </LegalP>
        </FaqItem>
        <FaqItem q="Czy są reklamy?">
          <LegalP>
            Reklamy Google mogą się pojawić tylko poza rozgrywką: {AD_PLACE_LIST.join(', ')}. Najwyżej jedna na
            ekranie, z etykietą „Reklama”, i nigdy {AD_NEVER_TEXT}. Są niespersonalizowane, więc Google nie dobiera
            ich na podstawie Twoich wizyt w innych witrynach.
          </LegalP>
          <LegalP>
            Reklamowe pliki cookie Google zapisuje dopiero wtedy, gdy klikniesz „Akceptuj” w banerze cookies. Po
            „Tylko niezbędne” reklama nadal może się pokazać, ale bez reklamowych plików cookie. Zdanie zmienisz w
            każdej chwili w{' '}
            <Link href="/cookies#zgoda" className={GUIDE_LINK}>
              polityce cookies
            </Link>
            , a wszystko o reklamach opisujemy w{' '}
            <Link href="/privacy#reklamy" className={GUIDE_LINK}>
              polityce prywatności
            </Link>
            .
          </LegalP>
          <LegalP>
            Możesz też dobrowolnie obejrzeć reklamę za monety albo diamenty, kilka razy dziennie. Taka reklama nie
            włącza się sama: tylko po naciśnięciu przycisku. Reklamy pomagają opłacić serwer.
          </LegalP>
        </FaqItem>
      </Group>
    ),
  },
  {
    id: 'dane',
    title: 'Dane i prywatność',
    content: (
      <Group>
        <FaqItem q="Jakie dane o mnie zbiera gra?">
          <LegalP>
            Tylko to, czego potrzebuje: konto, wyniki, ekwipunek, znajomych i to, co do nas napiszesz. Nie sprzedajemy
            danych i nie przekazujemy ich nikomu w celach marketingowych. Pełna lista danych, firm, które je dla nas
            przetwarzają, i Twoich praw jest w{' '}
            <Link href="/privacy" className={GUIDE_LINK}>
              polityce prywatności
            </Link>
            , a lista plików cookie i zapisów w przeglądarce w{' '}
            <Link href="/cookies" className={GUIDE_LINK}>
              polityce cookies
            </Link>
            .
          </LegalP>
        </FaqItem>
        <FaqItem q="Jak dostać kopię danych albo usunąć konto?">
          <LegalP>
            W grze nie ma jeszcze do tego przycisku. Napisz przez{' '}
            <Link href="/contact" className={GUIDE_LINK}>
              formularz kontaktowy
            </Link>
            , że chcesz kopię danych albo usunięcie konta, a zajmiemy się tym ręcznie. Co dokładnie usuwamy i co
            zostaje, opisujemy w{' '}
            <Link href="/privacy#twoje-prawa" className={GUIDE_LINK}>
              polityce prywatności
            </Link>
            .
          </LegalP>
        </FaqItem>
      </Group>
    ),
  },
  {
    id: 'pomoc',
    title: 'Pomoc i zgłoszenia',
    content: (
      <Group>
        <FaqItem q="Jak zgłosić błąd?">
          <LegalP>
            W{' '}
            <Link href="/contact" className={GUIDE_LINK}>
              formularzu kontaktu
            </Link>{' '}
            wybierz kategorię „Błąd”. Opisz krok po kroku, co się działo, co poszło nie tak i co powinno się stać, i
            dopisz, czy to telefon, czy komputer. Zrzut ekranu bardzo pomaga. Za potwierdzone zgłoszenie dostajesz
            odznakę Łowca bugów. Szybkie pytania możesz też zadać na{' '}
            <ExternalLink href="/discord">Discordzie</ExternalLink>.
          </LegalP>
        </FaqItem>
        <FaqItem q="Jak dodać do gry swoje miejsce w szkole?">
          <LegalP>
            W grze jest strona{' '}
            <Link href="/submit-location" className={GUIDE_LINK}>
              „Dodaj lokację”
            </Link>
            . Zrób zdjęcie 360° telefonem, na przykład darmową aplikacją Polycam w trybie 360°, stojąc na środku
            miejsca i powoli obracając się dookoła. Wyeksportuj je jako JPG, PNG albo WEBP, najlepiej w proporcjach 2:1
            (do {UPLOAD_MAX_MB} MB), wgraj, zaznacz miejsce i piętro na planie, nadaj nazwę i, jeśli chcesz, dopisz
            notkę dla moderacji.
          </LegalP>
          <LegalP>
            Zgłoszenie trafia do moderacji i pojawia się w grze dopiero po akceptacji. Dodawanie lokacji wymaga konta,
            a naraz możesz mieć najwyżej {UPLOAD_MAX_PENDING} zgłoszeń czekających na sprawdzenie.
          </LegalP>
        </FaqItem>
        <FaqItem q="Kto robi GórkaGuessera?">
          <LegalP>
            Górka Dev, czyli uczniowski zespół, który prowadzi grę dla Szkoły Górki. Więcej o tym, skąd się wzięła i
            jak możesz pomóc, piszemy na stronie{' '}
            <Link href="/o-nas" className={GUIDE_LINK}>
              O projekcie
            </Link>
            .
          </LegalP>
        </FaqItem>
      </Group>
    ),
  },
  {
    id: 'granie',
    title: 'Granie',
    content: (
      <Group>
        <FaqItem q="Jak liczone są punkty?">
          <LegalP>
            Za rundę dostajesz od 0 do {MAX_ROUND_SCORE} punktów. Złe piętro to zawsze 0, a na dobrym piętrze liczy
            się odległość pinezki od prawdziwego miejsca. Tabela z przykładami jest w{' '}
            <Link href="/jak-grac#punkty" className={GUIDE_LINK}>
              poradniku
            </Link>
            .
          </LegalP>
        </FaqItem>
        <FaqItem q="Czy zagram na telefonie?">
          <LegalP>
            Tak, w przeglądarce, bez instalowania aplikacji. Mapa wysuwa się na całą wysokość ekranu, przybliżasz ją
            dwoma palcami, a przyciski są na tyle duże, że łatwo trafić w nie kciukiem. Telefony dostają lżejsze
            wersje panoram, żeby szybciej się ładowały, a w Eksploruj w rogu widoku 360° jest mały plan.
          </LegalP>
        </FaqItem>
        <FaqItem q="Czy jest tryb ciemny?">
          <LegalP>
            Tak. Gra domyślnie bierze motyw z ustawień systemu, a w panelu „Ustawienia” przełączysz go ręcznie.
          </LegalP>
        </FaqItem>
        <FaqItem q="Czy gra jest dostępna dla każdego?">
          <LegalP>
            Staramy się. W Ustawieniach są „Mniej ruchu” (zatrzymuje wszystkie animacje), „Wysoki kontrast” i
            wyłącznik efektu kończącego się czasu. Rundę rozegrasz samą klawiaturą, razem z postawieniem pinezki, a{' '}
            <Link href="/jak-grac#klawisze" className={GUIDE_LINK}>
              listę skrótów
            </Link>{' '}
            w trakcie rundy pokazuje klawisz <Key>?</Key>. Ważne komunikaty, jak wyzwania i zaproszenia, czytniki
            ekranu odczytują same. Czego jeszcze brakuje, uczciwie piszemy w{' '}
            <Link href="/dostepnosc" className={GUIDE_LINK}>
              deklaracji dostępności
            </Link>
            .
          </LegalP>
        </FaqItem>
        <FaqItem q="Czy mogę grać ze znajomymi?">
          <LegalP>
            Tak. Załóż prywatny pokój i wyślij znajomym kod albo link, zaproś ich z listy znajomych albo wyzwij kogoś
            na pojedynek. Online jest {MODE_ORDER.length} trybów, od spokojnego Klasyka po Nagłą śmierć. Wszystkie opisujemy
            na stronie{' '}
            <Link href="/tryby#tryby-online" className={GUIDE_LINK}>
              Tryby gry
            </Link>
            .
          </LegalP>
        </FaqItem>
      </Group>
    ),
  },
]

export default function FaqPage() {
  return (
    <LegalShell
      title="Najczęstsze pytania"
      intro="Odpowiedzi na pytania, które słyszymy najczęściej: o konto i logowanie, pieniądze i reklamy, dane, zgłaszanie błędów i granie na telefonie. Kliknij pytanie, żeby zobaczyć odpowiedź."
      sections={SECTIONS}
      warning={
        <LegalWarning>
          Nie ma tu Twojego pytania?{' '}
          <Link href="/contact" className={WARNING_LINK}>
            Napisz do nas
          </Link>
          , odpowiemy.
        </LegalWarning>
      }
      footerLinks={guideFooterLinks('/faq')}
    />
  )
}
