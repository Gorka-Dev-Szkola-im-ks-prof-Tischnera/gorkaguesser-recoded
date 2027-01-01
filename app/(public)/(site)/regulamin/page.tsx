import Link from 'next/link'
import { plNumber } from '@/components/site/format'
import { LegalPage } from '@/components/site/LegalPage'
import { sitePageMetadata } from '@/components/site/metadata'
import { SETTINGS } from '@/components/site/pages'
import type { Part } from '@/components/site/parts'
import { COIN_PRICE } from '@/lib/apiTypes'
import { hotkeyCaps } from '@/lib/gameHotkeys'
import { LEGAL_CHANGES } from '@/lib/legalRegistry'
import { plural } from '@/lib/mapCoverage'
import { SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import { CHALLENGE_TTL_MS, INVITE_TTL_MS } from '@/lib/socket/realtimeContract'
import { CHAT_HISTORY_MAX } from '@/lib/versusChat'
import { MODE_ORDER, MODE_RULES } from '@/lib/versusModes'
import { EARN_RULES, POWER_UPS, POWER_UP_ORDER } from '@/lib/versusPowerUps'
import { POWER_UP_MAX_HELD } from '@/lib/versusTypes'

/*
 * The one rulebook. /terms redirects here for good (next.config.ts), and the browser keeps the #fragment across that redirect, so parts
 * that were renamed keep their old ids (`was`).
 *
 * Numbers that the game enforces (names of modes, power-ups and how they are earned, the length of the pass, the clocks of invitations, the
 * history of the chat, the price of the coin) are read from the modules that enforce them. The name of the season below is copy.
 */

export const metadata = sitePageMetadata({
  title: 'Regulamin',
  description:
    'Zasady GórkaGuessera w jednym miejscu: konto szkolne, gra fair, Versus i pojedynki, czat, power-upy, sezony i karnet, sklep bez prawdziwych pieniędzy, GorkaCoin, moderacja i odwołania.',
  path: '/regulamin',
})

const CHALLENGE_S = Math.round(CHALLENGE_TTL_MS / 1000)
const INVITE_MIN = Math.round(INVITE_TTL_MS / 60_000)
const MODE_NAMES = MODE_ORDER.map((m) => MODE_RULES[m].label).join(', ')

/** Polish quotation marks around a name. */
const q = (name: string) => `„${name}”`

const PARTS: Part[] = [
  {
    id: 'postanowienia-ogolne',
    name: 'Postanowienia ogólne',
    content: <p>Ten regulamin opisuje zasady gry w GórkaGuessera, grę o Szkole Górki, robioną dla jej uczniów i pracowników. Grając, akceptujesz te zasady. Wszystko, co tu jest, dotyczy też gości grających bez konta, o ile pasuje.</p>,
  },
  {
    id: 'opis-serwisu',
    name: 'Opis serwisu',
    content: <p>GórkaGuesser to gra: na podstawie zdjęć panoramicznych zgadujesz, w którym miejscu szkoły stoisz. Solo zagrasz bez konta jako gość. Konto zapisuje wyniki, walutę, poziomy i miejsce w rankingu, a do tego otwiera mecze Versus, znajomych, czat, karnet i sklep. Gra jest darmowa.</p>,
  },
  {
    id: 'rejestracja-i-konto',
    was: ['zasady-konta'],
    name: 'Konto',
    content: (
      <ul>
        <li><b>Konto zakładasz na dwa sposoby</b>: nickiem, adresem e-mail i hasłem albo szkolnym mailem przez GorkaAPI, szkolne logowanie Górki. GórkaGuesser nie dostaje Twojego hasła do GorkaAPI.</li>
        <li>Adres e-mail konta z hasłem potwierdzasz kodem z wiadomości, najpóźniej trzy dni po założeniu. Potem bez tego nie zagrasz.</li>
        <li>Do konta z hasłem możesz podpiąć konto szkolne, kiedy zechcesz.</li>
        <li>Rejestracja jest dobrowolna i bezpłatna. Jedna osoba ma jedno konto.</li>
        <li>Nie udostępniaj konta ani danych logowania. Odpowiadasz za to, co dzieje się na Twoim koncie.</li>
        <li>Nazwa użytkownika i nazwa wyświetlana nie mogą zawierać wulgaryzmów, treści obraźliwych ani danych osobowych innych osób.</li>
        <li>Konto, kopię danych albo jego usunięcie załatwisz przez <Link href="/contact?kategoria=konto">Kontakt, kategoria „Konto”</Link>. Szczegóły są w <Link href="/privacy#twoje-prawa">polityce prywatności</Link>.</li>
      </ul>
    ),
  },
  {
    id: 'zasady-korzystania',
    name: 'Gra fair',
    content: (
      <ul>
        <li><b>Żadnych botów, skryptów ani automatów</b>, które grają, zgadują albo zbierają nagrody za Ciebie. Dotyczy to też rozszerzeń przeglądarki i podglądania kodu strony w poszukiwaniu odpowiedzi.</li>
        <li>Za botowanie grozi ban konta i wszystkich kont, które moderator uznał za należące do tej samej osoby. Punkty zdobyte w ten sposób dla klasy są jej odbierane.</li>
        <li>Nie zakładaj kont, żeby nabijać sobie nagrody za polecenia, prezenty albo ranking.</li>
        <li>Nie podpowiadaj na żywo w meczach Versus i nie ustawiaj wyników z kolegą. Błąd w grze zgłoś, zamiast go wykorzystywać: za potwierdzony błąd jest odznaka „Łowca bugów”.</li>
        <li>Nie zakłócaj działania serwisu i nie próbuj dostać się do cudzych kont.</li>
      </ul>
    ),
  },
  {
    id: 'wersus',
    name: 'Versus, pojedynki i zaproszenia',
    fresh: 'zmiana',
    content: (
      <>
        <p>Do gry w Versus trzeba mieć konto: i żeby założyć pokój, i żeby do niego dołączyć. Tryby: {MODE_NAMES}. Grasz w jednym meczu naraz.</p>
        <ul>
          <li><b>Pojedynek z wyzwania:</b> wyzwanie czeka {CHALLENGE_S} {plural(CHALLENGE_S, 'sekundę', 'sekundy', 'sekund')}, a między dwiema osobami może czekać tylko jedno naraz.</li>
          <li><b>Zaproszenie do pokoju</b> jest ważne przez {INVITE_MIN} {plural(INVITE_MIN, 'minutę', 'minuty', 'minut')} albo do startu meczu.</li>
          <li>Kto może Cię wyzywać i zapraszać, wybierasz w <Link href={SETTINGS}>Ustawieniach</Link>: „Kto może mnie zapraszać” (wszyscy, znajomi, nikt). Zablokowana osoba nie wyśle Ci ani wyzwania, ani zaproszenia.</li>
          <li>Nie spamuj wyzwaniami i zaproszeniami. Odrzucenie albo brak odpowiedzi to też odpowiedź.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'czat',
    name: 'Czat, zgłoszenia i blokady',
    content: (
      <ul>
        <li>Czat jest w pokojach Versus. Pisz tak, jak mówiłbyś na korytarzu przy nauczycielu: bez wyzwisk, gróźb, nękania, spamu i cudzych danych osobowych. Wulgaryzmy maskujemy automatycznie.</li>
        <li>Gracz, który dołącza albo wraca do pokoju, widzi ostatnie {CHAT_HISTORY_MAX} wiadomości. Po zamknięciu pokoju czat znika.</li>
        <li><b>Zgłoś:</b> przy wiadomości na czacie i w profilu gracza. Moderator dostaje zgłoszoną wiadomość razem z dwiema poprzednimi, żeby widzieć kontekst. Zgłaszaj tylko prawdziwe problemy.</li>
        <li><b>Blokada</b> działa w obie strony: nie widzicie się w wyszukiwarce i na czacie, nie zaprosicie się i nie wyzwiecie. Zablokowana osoba nie dostaje o tym powiadomienia.</li>
        <li>Poważniejsze sprawy zgłoś przez <Link href="/contact?kategoria=gracz">Kontakt, kategoria „Zgłoszenie gracza”</Link>.</li>
      </ul>
    ),
  },
  {
    id: 'power-upy',
    name: 'Power-upy',
    content: (
      <>
        <p>
          Power-upy są tylko w Versus. Nie kupisz ich: zdobywasz je w trakcie meczu i tracisz, gdy mecz się skończy. Trzymasz najwyżej {POWER_UP_MAX_HELD}, w jednej rundzie użyjesz jednego (klawisze{' '}
          {[...hotkeyCaps('powerUp1'), ...hotkeyCaps('powerUp2')].map((cap, k) => <span key={cap}>{k > 0 && ' i '}<kbd>{cap}</kbd></span>)}). Zdobywasz je, najwyżej jeden na rundę, za:
        </p>
        <ul>{EARN_RULES.map((rule, k) => <li key={rule}>{rule}{k < EARN_RULES.length - 1 ? ',' : '.'}</li>)}</ul>
        <ul>{POWER_UP_ORDER.map((key) => <li key={key}><b>{POWER_UPS[key].label}:</b> {POWER_UPS[key].desc}</li>)}</ul>
        <p>{`Pokój rozdaje tylko te, które działają w jego trybie: ${q(POWER_UPS.extra_time.label)} nie ma w trybie ${q(MODE_RULES.blitz.label)} ani bez limitu czasu, ${q(POWER_UPS.shield.label)} jest tylko w trybach ${q(MODE_RULES.health_loss.label)} i ${q(MODE_RULES.duel.label)}, a ${q(POWER_UPS.clear_view.label)} tylko wtedy, gdy pokój gra z modyfikatorami obrazu.`}</p>
        <p><b>Jak je wyłączyć:</b> gospodarz pokoju ma przełącznik „Power-upy” w ustawieniach pokoju (szybki mecz startuje bez nich, rankingowy mecz z botem nigdy ich nie ma). Sam możesz z nich zrezygnować w <Link href={SETTINGS}>Ustawieniach</Link>, przełącznik „Power-upy w grach online”. Wtedy nie dostajesz ich Ty, a reszta pokoju gra według ustawień pokoju.</p>
      </>
    ),
  },
  {
    id: 'karnet',
    name: 'Sezon i karnet',
    fresh: 'zmiana',
    content: (
      <ul>
        <li>Każdy sezon ma własny karnet: tor z {SEASON_TRACK_LENGTH} poziomami, a na każdym poziomie jest nagroda. Pierwszy sezon na tych zasadach to „Plan lekcji”.</li>
        <li>Karnet odblokowują <b>punkty karnetu</b>: dostajesz je razem z każdym XP za grę i zadania, punkt za punkt. Poziom konta nie ma tu znaczenia.</li>
        <li><b>Nowy sezon to nowy start dla wszystkich.</b> Poziom konta, XP, karnet i punkty karnetu wracają do początku, a ranking sezonu liczy się od zera.</li>
        <li>Monety, gemy, przedmioty, odznaki, znajomi, klasa i statystyki z całej gry zostają. Wyniki poprzednich sezonów są na stronie <Link href="/sezony">Sezony</Link>.</li>
        <li>Karnet jest darmowy i jeden dla wszystkich. Nie ma płatnej wersji ani przyspieszania za pieniądze.</li>
        <li>Nagrody odbierasz sam, na stronie karnetu, w trakcie sezonu. Strona pokazuje tor sezonu, który właśnie trwa.</li>
      </ul>
    ),
  },
  {
    id: 'sklep-i-waluta',
    name: 'Sklep i waluta w grze',
    fresh: 'zmiana',
    content: (
      <ul>
        <li><b>Monety i gemy istnieją tylko w grze.</b> Zdobywasz je grając, za zadania, nagrody i reklamy z nagrodą, które oglądasz z własnej woli. Nie da się ich kupić za prawdziwe pieniądze ani wypłacić. Jedyna rzecz spoza gry, którą za nie dostaniesz, to <a href="#gorkacoin">GorkaCoin</a>.</li>
        <li>W sklepie są kosmetyki, boostery i skrzynki. Nic z tego nie pomaga trafić na mapie: żadnego „zapłać, żeby wygrać”.</li>
        <li>Część oferty zmienia się codziennie. „Stała oferta” jest dostępna zawsze.</li>
        <li><b>Przedmioty sezonu są tylko w swoim sezonie.</b> Gdy się kończy, znikają ze sklepu i ze skrzynek, a na prezent też już ich nie wyślesz. Kto je ma, ten je zachowuje i dalej może nosić. Mogą już nie wrócić.</li>
        <li>Przedmioty są przypisane do konta. Zakupów za walutę z gry nie zwracamy i nie wymieniamy. Prezenty dla znajomych są w porządku; handel kontami, przedmiotami albo walutą za prawdziwe pieniądze jest zabroniony.</li>
        <li>Ceny, oferta i rotacja mogą się zmieniać. Jeśli błąd sklepu da komuś coś za darmo albo zabierze walutę, administracja może to wyrównać.</li>
      </ul>
    ),
  },
  {
    id: 'gorkacoin',
    name: 'GorkaCoin i nagrody',
    fresh: 'nowe',
    content: (
      <>
        <p>GorkaCoin to prawdziwa moneta z drukarki 3D, z numerem i kodem QR z tyłu. Jest ich 100.</p>
        <ul>
          <li><b>W sklepie</b> kosztuje {plNumber(COIN_PRICE.coins)} monet i {plNumber(COIN_PRICE.gems)} gemów. Jedna osoba może mieć jedną monetę, a gdy pula w sklepie się skończy, nie da się jej już kupić.</li>
          <li><b>Liczą się tylko monety i gemy z grania.</b> Tych z reklam z nagrodą nie da się na nią wydać, bo zasady Google nie pozwalają zamieniać ich na rzeczy spoza gry.</li>
          <li><b>Nagroda w rankingu miesiąca:</b> moneta może być nagrodą za pierwsze miejsce. Kiedy tak jest, piszemy o tym przy rankingu. Konta zbanowane za oszukiwanie się nie liczą.</li>
          <li><b>Odbiór</b> tylko osobiście, w szkole. Żeby się umówić, potrzebujemy Twojego Discorda albo Instagrama. Co się z nim dzieje, opisuje <Link href="/privacy#dane-gorkacoin">polityka prywatności</Link>.</li>
          <li>Dopóki moneta nie jest u Ciebie, możesz zrezygnować, a monety i gemy wrócą na konto.</li>
          <li>To pamiątka, nie pieniądz: nie wymieniamy jej na gotówkę.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'odznaki',
    name: 'Odznaki',
    content: (
      <ul>
        <li>Większość odznak gra przyznaje sama, za serię dni, poziom, wygrane w Versus albo podpięcie konta szkolnego.</li>
        <li>Odznaki specjalne („Oficjalny współtwórca”, „Moderator”, „Łowca bugów”) przyznaje administracja według własnego uznania. Nie ma do nich prawa z automatu, nie da się ich kupić ani o nie licytować. Administracja może je też odebrać.</li>
      </ul>
    ),
  },
  {
    id: 'przesylanie-tresci',
    was: ['dodawanie-tresci'],
    name: 'Przesyłanie zdjęć',
    content: (
      <ul>
        <li>Panoramy muszą być zrobione na terenie szkoły.</li>
        <li>Nie przesyłaj zdjęć z rozpoznawalnymi osobami bez ich zgody.</li>
        <li>Każde przesłane miejsce przed publikacją sprawdza moderator.</li>
        <li>Przesyłając zdjęcie, pozwalasz nam używać go w grze. Administracja może usunąć każdą treść, która łamie regulamin.</li>
      </ul>
    ),
  },
  {
    id: 'sankcje',
    name: 'Moderacja i kary',
    content: (
      <>
        <p>Zgłoszenia czytają ludzie: moderatorzy i administracja. Automatyczne wykrywanie botów tylko podsuwa im sprawy, nigdy samo nie blokuje.</p>
        <ul>
          <li><b>Ostrzeżenie</b> przychodzi jako powiadomienie, z powodem. Trzecie ostrzeżenie oznacza automatyczną blokadę konta.</li>
          <li><b>Wyciszenie:</b> przez wskazany czas nie piszesz na czacie, a gra działa dalej.</li>
          <li><b>Blokada konta</b> (ban): na zablokowane konto nie da się zalogować ani nim grać. Przy oszukiwaniu obejmuje też potwierdzone konta tej samej osoby.</li>
          <li>Przy ciężkich naruszeniach możemy pominąć ostrzeżenia i od razu zablokować konto.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'odwolania',
    name: 'Odwołania',
    content: <p>Nie zgadzasz się z ostrzeżeniem, wyciszeniem albo blokadą? Napisz przez <Link href="/contact?kategoria=konto">Kontakt, kategoria „Konto”</Link>; formularz działa też bez logowania. Podaj nazwę konta i krótko wyjaśnij, co się stało. Każde odwołanie czyta człowiek z administracji. Odpowiemy w wątku na stronie Kontakt, a jeśli piszesz bez logowania, na podany adres e-mail.</p>,
  },
  {
    id: 'odpowiedzialnosc',
    name: 'Odpowiedzialność',
    content: <p>Gra jest projektem uczniowskim, dostępnym w stanie „takim, jaki jest”, bez gwarancji ciągłości działania. Nie odpowiadamy za przerwy w działaniu ani za utratę postępów z powodu awarii.</p>,
  },
  {
    id: 'zmiany-regulaminu',
    name: 'Zmiany regulaminu',
    content: <p>Regulamin może się zmienić. Datę ostatniej zmiany i listę zmian widzisz na górze tej strony. O istotnych zmianach powiemy w grze. Dalsza gra po zmianie oznacza, że ją akceptujesz.</p>,
  },
  { id: 'kontakt', name: 'Kontakt', content: <p>Pytania o regulamin wysyłaj przez stronę <Link href="/contact">Kontakt</Link>.</p> },
]

export default function RegulaminPage() {
  return <LegalPage page="terms" changes={LEGAL_CHANGES.regulamin} parts={PARTS} />
}
