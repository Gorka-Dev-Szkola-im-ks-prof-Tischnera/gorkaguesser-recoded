import Link from 'next/link'
import type { ReactNode } from 'react'
import AdSlot from '@/components/ads/AdSlot'
import { BtnLink } from '@/components/redesign/ui'
import { plNumber } from '@/components/site/format'
import { sitePageMetadata } from '@/components/site/metadata'
import { DISCORD, SETTINGS } from '@/components/site/pages'
import { Away, Fold, TapeTitle } from '@/components/site/parts'
import { ReadPage } from '@/components/site/ReadPage'
import { COIN_PRICE } from '@/lib/apiTypes'
import { MAX_ROUND_SCORE, ROUNDS_PER_GAME } from '@/lib/constants'
import { AD_NEVER, AD_PLACES } from '@/lib/legalRegistry'
import { MODE_ORDER } from '@/lib/versusModes'

/*
 * The questions players ask most. Each one is a native <details>, so every answer is in the HTML, and where an answer quotes a number or a
 * list it reads it from the module the game uses.
 */

export const metadata = sitePageMetadata({
  title: 'Najczęstsze pytania',
  description:
    'Odpowiedzi na pytania o GórkaGuessera: konto i szkolne logowanie, nowy sezon, GorkaCoin, pieniądze i reklamy, dane, zgłaszanie błędów, granie na telefonie i ze znajomymi.',
  path: '/faq',
})

/** app/api/locations/submit/route.ts (it brings the database client along): how big a photo may be, and how many may wait */
const UPLOAD_MAX_MB = 20
const UPLOAD_MAX_PENDING = 5
/** lib/socket/roomState.ts: how long the quick match looks for a person before it offers a bot */
const QUICK_MATCH_WAIT_S = 25

const AD_LIST = Object.values(AD_PLACES).join(', ')
const AD_NEVER_LIST = AD_NEVER.join(', ').replace(/, ([^,]*)$/, ' ani $1')

interface Question {
  /** an address older than this page points here */
  id?: string
  q: string
  a: ReactNode
}

const GROUPS: { id: string; name: string; questions: Question[] }[] = [
  {
    id: 'granie',
    name: 'Granie',
    questions: [
      {
        q: 'Czy muszę mieć konto, żeby grać?',
        a: <p>Nie. <Link href="/guest-game">Solo</Link> zagrasz od razu jako gość: {ROUNDS_PER_GAME} rund bez zegara, punkty liczone jak zawsze. W <Link href="/lern-map">Eksploruj</Link> pochodzisz po szkole. Konto jest potrzebne do meczów Versus i do wszystkiego, co się zapisuje: monet, poziomu, karnetu, zakupów w sklepie, Puzzli dnia, znajomych i miejsca w rankingu.</p>,
      },
      {
        q: 'Jak liczone są punkty?',
        a: <p>Za rundę dostajesz od 0 do {MAX_ROUND_SCORE} punktów. Złe piętro to zawsze 0, a na dobrym piętrze liczy się odległość pinezki od prawdziwego miejsca. Tabela z przykładami jest w <Link href="/jak-grac#punkty">poradniku</Link>.</p>,
      },
      {
        q: 'Jak zagrać ze znajomymi?',
        a: <p>Wejdź w Versus i kliknij „Stwórz pokój”. Dostajesz kod z sześciu znaków, który wysyłasz ekipie. Możesz też zaprosić kogoś z listy znajomych albo wyzwać go na pojedynek. Do wyboru jest {MODE_ORDER.length} trybów, od Klasyka po Nagłą śmierć. Wszystkie opisujemy w <Link href="/tryby#tryby-online">trybach gry</Link>.</p>,
      },
      {
        q: 'Nikogo nie ma online. Co wtedy?',
        a: <p>Szybki mecz szuka człowieka przez {QUICK_MATCH_WAIT_S} sekund, a potem podsuwa bota na Twoim poziomie. Za mecz z botem i tak zmienia się Twoje ELO. Na ekranie Versus widzisz też, kto ze znajomych jest akurat w grze.</p>,
      },
      {
        q: 'Czy zagram na telefonie?',
        a: <p>Tak, w zwykłej przeglądarce. Nic nie instalujesz. Plan przybliżasz dwoma palcami, a telefony dostają lżejsze wersje zdjęć, żeby szybciej się ładowały.</p>,
      },
      {
        q: 'Jak wyłączyć dźwięki?',
        a: <p>W <Link href={SETTINGS}>Ustawieniach</Link>, w części „Dźwięk”. Jest tam wyłącznik i trzy głośności. Ustawienie zostaje na tym urządzeniu, więc telefon może grać, a szkolny komputer milczeć.</p>,
      },
      {
        q: 'Czy gra jest dostępna dla każdego?',
        a: <p>Staramy się. W Ustawieniach są „Mniej ruchu”, „Wysoki kontrast” i wyłącznik efektu kończącego się czasu. Rundę rozegrasz samą klawiaturą, razem z postawieniem pinezki, a <Link href="/jak-grac#klawisze">listę skrótów</Link> w trakcie rundy pokazuje klawisz <kbd>?</kbd>. Czego jeszcze brakuje, uczciwie piszemy na stronie <Link href="/dostepnosc">Dostępność</Link>.</p>,
      },
    ],
  },
  {
    id: 'konto',
    name: 'Konto',
    questions: [
      {
        q: 'Jak założyć konto?',
        a: (
          <>
            <p>Wejdź w <Link href="/register">Pierwszy raz</Link>, wpisz nick, e-mail i hasło i kliknij „Zakładam konto”. Od razu jesteś w grze. Na maila przyjdzie kod z 6 cyfr, masz 3 dni, żeby go wpisać.</p>
            <p>Jesteś z Górki? Pod spodem jest „Mam szkolny mail”: konto zrobi się samo, z nazwą i klasą ze szkolnego systemu.</p>
          </>
        ),
      },
      {
        q: 'Jak zalogować się szkolnym kontem?',
        a: (
          <>
            <p>Na <Link href="/login">stronie logowania</Link> kliknij „Zaloguj szkolnym kontem”. Otworzy się GorkaAPI, szkolny system logowania, i tam podajesz swoje dane. Do gry nic nie trafia, dopóki nie potwierdzisz tego w GorkaAPI.</p>
          </>
        ),
      },
      {
        q: 'Jak zalogować się na konto z hasłem?',
        a: <p>Na stronie logowania rozwiń „Mam konto na hasło” i wpisz nick albo e-mail. Stare konta działają dalej. Szkolne konto podepniesz potem w Ustawieniach. Robisz to sam, po zalogowaniu: ten sam adres e-mail nie wystarczy, bo nie dowodzi, że konto jest Twoje.</p>,
      },
      {
        q: 'Czy nowy sezon kasuje mój poziom?',
        a: <p>Tak, i to wszystkim naraz. Poziom, doświadczenie, karnet i punkty sezonu startują od nowa. Monety, gemy, przedmioty, znajomi, klasa i statystyki z całej gry zostają. Jak komu poszło w poprzednim sezonie, sprawdzisz na stronie <Link href="/sezony">Sezony</Link>.</p>,
      },
      {
        q: 'Co się dzieje z rzeczami ze starego sezonu?',
        a: <p>Co masz, zostaje Twoje i dalej możesz to nosić, z podpisem, w którym sezonie to zdobyłeś. Ze sklepu i ze skrzynek te rzeczy znikają, więc później nikt ich już nie kupi.</p>,
      },
    ],
  },
  {
    id: 'pieniadze',
    name: 'Pieniądze i reklamy',
    questions: [
      { q: 'Czy gra jest darmowa?', a: <p>Tak. Nie ma płatnych kont ani płatnych trybów. Wszystko, co jest w grze, odblokowujesz graniem.</p> },
      {
        q: 'Czy w grze kupię coś za prawdziwe pieniądze?',
        a: <p>Nie. Sklep przyjmuje tylko monety i gemy, które zdobywasz w grze: za rundy, mecze online, codzienną skrzynkę, zadania, karnet i Puzzle dnia. Nie ma w nim niczego, co pomaga trafić na mapie. Wpłata na Patreonie to dobrowolne wsparcie serwera, a nie zakup. Więcej na stronie <Link href="/o-nas#pomoc">O grze</Link>.</p>,
      },
      {
        q: 'Gdzie są reklamy?',
        a: (
          <>
            <p>Reklamy Google mogą się pojawić tylko poza rozgrywką: {AD_LIST}. Najwyżej jedna na ekranie, zawsze z podpisem „Reklama”, i nigdy {AD_NEVER_LIST}.</p>
            <p>Są niespersonalizowane, więc Google nie dobiera ich na podstawie tego, co oglądasz. Reklamowe pliki cookie zapisuje dopiero wtedy, gdy je zaakceptujesz. Zdanie zmienisz w każdej chwili na stronie <Link href="/cookies#zgoda">Cookies</Link>, a szczegóły są w <Link href="/privacy#reklamy">polityce prywatności</Link>.</p>
          </>
        ),
      },
      {
        q: 'Co daje obejrzenie reklamy?',
        a: <p>Na stronie <Link href="/earn">Zarabiaj</Link> możesz kilka razy dziennie obejrzeć reklamę za monety albo gemy. Sama się nie włączy. Wydasz je na kosmetyki i skrzynki, ale nie na GorkaCoina. Reklamy pomagają opłacić serwer.</p>,
      },
    ],
  },
  {
    id: 'gorkacoin',
    name: 'GorkaCoin',
    questions: [
      {
        q: 'Co to jest GorkaCoin?',
        a: <p>Prawdziwa moneta z drukarki 3D, z własnym numerem i kodem QR z tyłu. Jest ich 100. Kupisz ją w <Link href="/shop">sklepie</Link> za {plNumber(COIN_PRICE.coins)} monet i {plNumber(COIN_PRICE.gems)} gemów zdobytych graniem, po jednej na osobę.</p>,
      },
      {
        q: 'Jak ją odbiorę?',
        a: <p>W szkole, z ręki do ręki. Przy zamówieniu podajesz Discorda albo Instagrama i porę, o której najłatwiej Cię złapać. Dopóki jej nie odbierzesz, możesz zrezygnować, a monety i gemy wracają.</p>,
      },
      {
        q: 'Czy da się ją wygrać?',
        a: <p>Czasem. Bywa nagrodą w konkursach i za pierwsze miejsce w <Link href="/leaderboard">rankingu miesiąca</Link>. Kiedy jest do wygrania, piszemy o tym przy samym rankingu.</p>,
      },
    ],
  },
  {
    id: 'pomoc',
    name: 'Pomoc',
    questions: [
      {
        q: 'Jak zgłosić błąd?',
        a: <p>W <Link href="/contact?kategoria=blad">formularzu</Link> wybierz „Błąd” i napisz krok po kroku, co się działo, co poszło nie tak i czy to telefon, czy komputer. Za potwierdzone zgłoszenie dostajesz odznakę Łowca bugów. Szybkie pytania możesz też zadać na <Away href={DISCORD}>Discordzie</Away>.</p>,
      },
      {
        q: 'Zdjęcie pokazuje złe miejsce',
        a: <p>Zdarza się. Napisz przez <Link href="/contact?kategoria=blad">formularz</Link>, co jest na zdjęciu i na którym piętrze to naprawdę jest. Poprawimy pinezkę.</p>,
      },
      {
        q: 'Jak dodać do gry swoje miejsce w szkole?',
        a: (
          <>
            <p>Zrób zdjęcie 360° telefonem, na przykład darmową aplikacją Polycam, i wgraj je na stronie <Link href="/submit-location">Dodaj miejsce</Link>. Może być JPG, PNG albo WEBP w proporcjach 2:1, do {UPLOAD_MAX_MB} MB. Potem zaznaczasz miejsce na planie i nadajesz mu nazwę.</p>
            <p>W grze pojawia się dopiero, gdy moderacja je zaakceptuje. Potrzebujesz konta, a naraz może czekać najwyżej {UPLOAD_MAX_PENDING} Twoich zgłoszeń.</p>
          </>
        ),
      },
      {
        id: 'dane',
        q: 'Jakie dane o mnie zbiera gra?',
        a: <p>Tylko te, których potrzebuje: konto, wyniki, ekwipunek, znajomych i to, co do nas napiszesz. Nie sprzedajemy ich i nie przekazujemy nikomu w celach marketingowych. Pełna lista jest w <Link href="/privacy">polityce prywatności</Link>, a to, co zapisuje przeglądarka, na stronie <Link href="/cookies">Cookies</Link>.</p>,
      },
      {
        q: 'Jak dostać kopię danych albo usunąć konto?',
        a: <p>Napisz przez <Link href="/contact?kategoria=konto">formularz</Link>, kategoria „Konto”. Zajmujemy się tym ręcznie i odpowiadamy najpóźniej w ciągu miesiąca. Co dokładnie usuwamy, opisuje <Link href="/privacy#twoje-prawa">polityka prywatności</Link>.</p>,
      },
      { q: 'Kto robi GórkaGuessera?', a: <p>Górka Dev, zespół uczniów Szkoły Górki. Więcej na stronie <Link href="/o-nas">O grze</Link>.</p> },
    ],
  },
]

export default function FaqPage() {
  return (
    <ReadPage
      page="faq"
      contents={{ name: 'Na tej stronie', marks: GROUPS.map(({ id, name }) => ({ id, name })) }}
      more={<><h2 className="wp12-far">Dalej nie wiesz?</h2><p>Napisz, odpowiada człowiek.</p><div className="gcta"><BtnLink href="/contact" tone="l">Napisz do nas</BtnLink></div></>}
    >
      {GROUPS.map((group, g) => [
        g === 2 && <AdSlot key="ad" placement="landing" hasContent />,
        <TapeTitle key={group.id} id={group.id}>{group.name}</TapeTitle>,
        <div key={`${group.id}-list`} className="gfaq">
          {group.questions.map(({ id, q, a }, k) => <div key={q} className="gwr"><Fold id={id} name={q} open={g === 0 && k === 0}>{a}</Fold></div>)}
        </div>,
      ])}
    </ReadPage>
  )
}
