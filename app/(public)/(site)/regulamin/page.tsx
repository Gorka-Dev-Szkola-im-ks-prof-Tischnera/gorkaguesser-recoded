import Link from 'next/link'
import { ggArt } from '@/lib/ggAssets'
import { sitePageMetadata } from '@/components/site/metadata'
import { LEGAL_CHANGES, LEGAL_UPDATED } from '@/lib/legalRegistry'
import { hotkeyCaps } from '@/lib/gameHotkeys'
import { SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import { CHALLENGE_TTL_MS, INVITE_TTL_MS } from '@/lib/socket/realtimeContract'
import { CHAT_HISTORY_MAX } from '@/lib/versusChat'
import { MODE_ORDER, MODE_RULES } from '@/lib/versusModes'
import { EARN_RULES, POWER_UPS, POWER_UP_ORDER } from '@/lib/versusPowerUps'
import { POWER_UP_MAX_HELD } from '@/lib/versusTypes'
import {
  LegalItem,
  LegalList,
  LegalP,
  LegalShell,
  LegalTerm,
  LegalWarning,
  type LegalSection,
} from '../../_shared/LegalShell'

/*
 * The one rulebook. /terms ("Warunki korzystania") used to be a second,
 * shorter copy of the same rules that drifted from this one; it now redirects
 * here permanently (next.config.ts), and the two sections only it had (what
 * the service is, and liability) live below.
 *
 * Old /terms anchors still land: the browser keeps the #fragment across the
 * redirect, and the two whose section was renamed have an empty anchor of the
 * old name at the top of the new section.
 *
 * Numbers that the game itself enforces (mode names, power-ups and how they
 * are earned, the pass length, the invite clocks, the chat history) are read
 * from the modules that enforce them, so the rulebook cannot drift from the
 * game. The season name below is copy, not logic: the live season comes from
 * lib/season.ts.
 */

export const metadata = sitePageMetadata({
  title: 'Regulamin',
  description:
    'Zasady GórkaGuessera w jednym miejscu: konto szkolne, gra fair, wersus i pojedynki, czat, power-upy, karnet, sklep bez prawdziwych pieniędzy, odznaki, moderacja i odwołania.',
  path: '/regulamin',
})

const LINK =
  'font-bold text-[var(--gg-link)] underline decoration-dashed underline-offset-2 hover:text-[var(--gg-pink)]'

/** An empty target for an anchor that used to point at /terms. */
function OldAnchor({ id }: { id: string }) {
  return <span id={id} aria-hidden className="block scroll-mt-24" />
}

/** "30 sekund", "10 minut": Polish counting for the few clocks quoted here. */
function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return `${n} ${one}`
  const tens = n % 100
  const units = n % 10
  if (units >= 2 && units <= 4 && (tens < 12 || tens > 14)) return `${n} ${few}`
  return `${n} ${many}`
}

const CHALLENGE_TIME = plural(Math.round(CHALLENGE_TTL_MS / 1000), 'sekunda', 'sekundy', 'sekund')
const INVITE_TIME = plural(Math.round(INVITE_TTL_MS / 60_000), 'minuta', 'minuty', 'minut')
const POWER_UP_CAPS = [...hotkeyCaps('powerUp1'), ...hotkeyCaps('powerUp2')]
const MODE_NAMES = MODE_ORDER.map((m) => MODE_RULES[m].label).join(', ')

/** Polish quotation marks around a name. */
const q = (name: string) => `„${name}”`

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded-[4px] border-2 border-[var(--gg-ink)] bg-[var(--gg-paper)] px-1.5 font-mono text-[12px] font-bold text-[var(--gg-ink)]">
      {children}
    </kbd>
  )
}

const SECTIONS: LegalSection[] = [
  {
    id: 'postanowienia-ogolne',
    title: 'Postanowienia ogólne',
    content: (
      <LegalP>
        Ten regulamin opisuje zasady gry w GórkaGuessera, grę dla uczniów i pracowników Szkoły Górki. Grając,
        akceptujesz te zasady. Wszystko, co tu jest, dotyczy też gości grających bez konta, o ile pasuje.
      </LegalP>
    ),
  },
  {
    id: 'opis-serwisu',
    title: 'Opis serwisu',
    content: (
      <LegalP>
        GórkaGuesser to gra: na podstawie zdjęć panoramicznych zgadujesz, w którym miejscu szkoły stoisz. Solo
        zagrasz bez konta jako gość. Konto zapisuje wyniki, walutę, poziomy i miejsce w rankingu, a do tego otwiera
        wersus, znajomych, czat, karnet i sklep. Gra jest darmowa.
      </LegalP>
    ),
  },
  {
    id: 'rejestracja-i-konto',
    title: 'Konto',
    content: (
      <>
        <OldAnchor id="zasady-konta" />
        <LegalList>
          <LegalItem>
            <LegalTerm>Nowe konta zakładasz szkolnym mailem, przez GorkaAPI</LegalTerm>, szkolne logowanie Górki.
            GórkaGuesser nie dostaje Twojego hasła do GorkaAPI.
          </LegalItem>
          <LegalItem>
            Stare konta z hasłem działają dalej: logujesz się jak dotąd, a konto szkolne możesz do nich podpiąć,
            kiedy zechcesz.
          </LegalItem>
          <LegalItem>Rejestracja jest dobrowolna i bezpłatna. Jedna osoba ma jedno konto.</LegalItem>
          <LegalItem>Nie udostępniaj konta ani danych logowania. Odpowiadasz za to, co dzieje się na Twoim koncie.</LegalItem>
          <LegalItem>
            Nazwa użytkownika i nazwa wyświetlana nie mogą zawierać wulgaryzmów, treści obraźliwych ani danych
            osobowych innych osób.
          </LegalItem>
          <LegalItem>
            Konto, kopię danych albo jego usunięcie załatwisz przez{' '}
            <Link href="/contact?kategoria=konto" className={LINK}>
              Kontakt, kategoria „Konto”
            </Link>
            . Szczegóły są w{' '}
            <Link href="/privacy#twoje-prawa" className={LINK}>
              polityce prywatności
            </Link>
            .
          </LegalItem>
        </LegalList>
      </>
    ),
  },
  {
    id: 'zasady-korzystania',
    title: 'Gra fair',
    content: (
      <LegalList>
        <LegalItem>
          <LegalTerm>Żadnych botów, skryptów ani automatów</LegalTerm>, które grają, zgadują albo zbierają nagrody za
          Ciebie. Dotyczy to też rozszerzeń przeglądarki i podglądania kodu strony w poszukiwaniu odpowiedzi.
        </LegalItem>
        <LegalItem>
          Za botowanie grozi ban konta i wszystkich kont, które moderator uznał za należące do tej samej osoby. Punkty
          zdobyte w ten sposób dla klasy są jej odbierane.
        </LegalItem>
        <LegalItem>Nie zakładaj kont, żeby nabijać sobie nagrody za polecenia, prezenty albo ranking.</LegalItem>
        <LegalItem>
          Nie podpowiadaj na żywo w meczach wersus i nie ustawiaj wyników z kolegą. Błąd w grze zgłoś, zamiast go
          wykorzystywać: za potwierdzony błąd jest odznaka „Łowca bugów”.
        </LegalItem>
        <LegalItem>Nie zakłócaj działania serwisu i nie próbuj dostać się do cudzych kont.</LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'wersus',
    title: 'Wersus, pojedynki i zaproszenia',
    content: (
      <>
        <LegalP>
          Wersus wymaga konta. Tryby: {MODE_NAMES}. Grasz w jednym meczu naraz.
        </LegalP>
        <LegalList>
          <LegalItem>
            <LegalTerm>Pojedynek z wyzwania:</LegalTerm> wyzwanie czeka {CHALLENGE_TIME}, a między dwiema osobami może
            czekać tylko jedno naraz.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Zaproszenie do pokoju</LegalTerm> jest ważne przez {INVITE_TIME} albo do startu meczu.
          </LegalItem>
          <LegalItem>
            Kto może Cię wyzywać i zapraszać, wybierasz w Ustawieniach: „Kto może mnie zapraszać” (wszyscy, znajomi,
            nikt). Zablokowana osoba nie wyśle Ci ani wyzwania, ani zaproszenia.
          </LegalItem>
          <LegalItem>
            Nie spamuj wyzwaniami i zaproszeniami. Odrzucenie albo brak odpowiedzi to też odpowiedź.
          </LegalItem>
        </LegalList>
      </>
    ),
  },
  {
    id: 'czat',
    title: 'Czat, zgłoszenia i blokady',
    content: (
      <LegalList>
        <LegalItem>
          Czat jest w pokojach wersus. Pisz tak, jak mówiłbyś na korytarzu przy nauczycielu: bez wyzwisk, gróźb,
          nękania, spamu i cudzych danych osobowych. Wulgaryzmy maskujemy automatycznie.
        </LegalItem>
        <LegalItem>
          Gracz, który dołącza albo wraca do pokoju, widzi ostatnie {CHAT_HISTORY_MAX} wiadomości. Po zamknięciu
          pokoju czat znika.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Zgłoś:</LegalTerm> przy wiadomości na czacie i w profilu gracza. Moderator dostaje zgłoszoną
          wiadomość razem z dwiema poprzednimi, żeby widzieć kontekst. Zgłaszaj tylko prawdziwe problemy.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Blokada</LegalTerm> działa w obie strony: nie widzicie się w wyszukiwarce i na czacie, nie
          zaprosicie się i nie wyzwiecie. Zablokowana osoba nie dostaje o tym powiadomienia.
        </LegalItem>
        <LegalItem>
          Poważniejsze sprawy zgłoś przez{' '}
          <Link href="/contact?kategoria=gracz" className={LINK}>
            Kontakt, kategoria „Zgłoszenie gracza”
          </Link>
          .
        </LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'power-upy',
    title: 'Power-upy',
    content: (
      <>
        <LegalP>
          Power-upy są tylko w wersusie. Nie kupisz ich: zdobywasz je w trakcie meczu i tracisz, gdy mecz się
          skończy. Trzymasz najwyżej {POWER_UP_MAX_HELD}, w jednej rundzie użyjesz jednego (klawisze{' '}
          {POWER_UP_CAPS.map((k, i) => (
            <span key={k}>
              {i > 0 && ' i '}
              <Kbd>{k}</Kbd>
            </span>
          ))}
          ). Zdobywasz je, najwyżej jeden na rundę, za:
        </LegalP>
        <LegalList>
          {EARN_RULES.map((rule, i) => (
            <LegalItem key={rule}>
              {rule}
              {i < EARN_RULES.length - 1 ? ',' : '.'}
            </LegalItem>
          ))}
        </LegalList>
        <LegalList>
          {POWER_UP_ORDER.map((key) => (
            <LegalItem key={key}>
              <LegalTerm>{POWER_UPS[key].label}:</LegalTerm> {POWER_UPS[key].desc}
            </LegalItem>
          ))}
        </LegalList>
        <LegalP>
          {`Pokój rozdaje tylko te, które działają w jego trybie: ${q(POWER_UPS.extra_time.label)} nie ma w trybie ${q(MODE_RULES.blitz.label)} ani bez limitu czasu, ${q(POWER_UPS.shield.label)} jest tylko w trybach ${q(MODE_RULES.health_loss.label)} i ${q(MODE_RULES.duel.label)}, a ${q(POWER_UPS.clear_view.label)} tylko wtedy, gdy pokój gra z modyfikatorami obrazu.`}
        </LegalP>
        <LegalP>
          <LegalTerm>Jak je wyłączyć:</LegalTerm> gospodarz pokoju ma przełącznik „Power-upy” w ustawieniach pokoju
          (szybki mecz startuje bez nich, rankingowy mecz z botem nigdy ich nie ma). Sam możesz z nich zrezygnować w
          Ustawieniach (zębatka w górnym pasku gry), przełącznik „Power-upy w grach online”. Wtedy nie dostajesz ich
          Ty, a reszta pokoju gra według ustawień pokoju.
        </LegalP>
      </>
    ),
  },
  {
    id: 'karnet',
    title: 'Karnet sezonu',
    content: (
      <LegalList>
        <LegalItem>
          Każdy sezon ma własny karnet: tor z {SEASON_TRACK_LENGTH} poziomami, a na każdym poziomie jest nagroda.
          Pierwszy sezon na tych zasadach to „Plan lekcji”.
        </LegalItem>
        <LegalItem>
          Karnet odblokowują <LegalTerm>punkty karnetu</LegalTerm>: dostajesz je razem z każdym XP za grę i zadania,
          punkt za punkt. Poziom konta nie ma tu znaczenia i nigdy się nie zeruje; punkty karnetu zerują się, gdy
          startuje nowy sezon.
        </LegalItem>
        <LegalItem>
          Karnet jest darmowy i jeden dla wszystkich. Nie ma płatnej wersji ani przyspieszania za pieniądze.
        </LegalItem>
        <LegalItem>
          Nagrody odbierasz sam, na stronie karnetu, w trakcie sezonu. Strona pokazuje tor sezonu, który właśnie
          trwa.
        </LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'sklep-i-waluta',
    title: 'Sklep i waluta w grze',
    content: (
      <LegalList>
        <LegalItem>
          <LegalTerm>Monety i gemy istnieją tylko w grze.</LegalTerm> Zdobywasz je grając, za zadania, nagrody i
          reklamy z nagrodą, które oglądasz z własnej woli. Nie da się ich kupić za prawdziwe pieniądze, wypłacić ani
          wymienić na nic poza grą.
        </LegalItem>
        <LegalItem>
          W sklepie są kosmetyki, boostery i skrzynki. Nic z tego nie pomaga trafić na mapie: żadnego „zapłać, żeby
          wygrać”.
        </LegalItem>
        <LegalItem>
          Część oferty zmienia się codziennie. „Stała oferta” jest dostępna zawsze. Nie ma przedmiotów na
          wyłączność: wszystko z karnetu pojawia się też w sklepie, w swojej kolejce rotacji.
        </LegalItem>
        <LegalItem>
          Przedmioty są przypisane do konta. Zakupów za walutę z gry nie zwracamy i nie wymieniamy. Prezenty dla
          znajomych są w porządku; handel kontami, przedmiotami albo walutą za prawdziwe pieniądze jest zabroniony.
        </LegalItem>
        <LegalItem>
          Ceny, oferta i rotacja mogą się zmieniać. Jeśli błąd sklepu da komuś coś za darmo albo zabierze walutę,
          administracja może to wyrównać.
        </LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'odznaki',
    title: 'Odznaki',
    content: (
      <LegalList>
        <LegalItem>
          Większość odznak gra przyznaje sama, za serię dni, poziom, wygrane w wersusie albo podpięcie konta
          szkolnego.
        </LegalItem>
        <LegalItem>
          Odznaki specjalne („Oficjalny współtwórca”, „Moderator”, „Łowca bugów”) przyznaje administracja według
          własnego uznania. Nie ma do nich prawa z automatu, nie da się ich kupić ani o nie licytować. Administracja
          może je też odebrać.
        </LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'przesylanie-tresci',
    title: 'Przesyłanie zdjęć',
    content: (
      <>
        <OldAnchor id="dodawanie-tresci" />
        <LegalList>
          <LegalItem>Panoramy muszą być zrobione na terenie szkoły.</LegalItem>
          <LegalItem>Nie przesyłaj zdjęć z rozpoznawalnymi osobami bez ich zgody.</LegalItem>
          <LegalItem>Każde przesłane miejsce przed publikacją sprawdza moderator.</LegalItem>
          <LegalItem>
            Przesyłając zdjęcie, pozwalasz nam używać go w grze. Administracja może usunąć każdą treść, która łamie
            regulamin.
          </LegalItem>
        </LegalList>
      </>
    ),
  },
  {
    id: 'sankcje',
    title: 'Moderacja i kary',
    content: (
      <>
        <LegalP>
          Zgłoszenia czytają ludzie: moderatorzy i administracja. Automatyczne wykrywanie botów tylko podsuwa im
          sprawy, nigdy samo nie blokuje.
        </LegalP>
        <LegalList>
          <LegalItem>
            <LegalTerm>Ostrzeżenie</LegalTerm> przychodzi jako powiadomienie, z powodem. Trzecie ostrzeżenie
            oznacza automatyczną blokadę konta.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Wyciszenie</LegalTerm>: przez wskazany czas nie piszesz na czacie, a gra działa dalej.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Blokada konta</LegalTerm> (ban): na zablokowane konto nie da się zalogować ani nim grać. Przy
            oszukiwaniu obejmuje też potwierdzone konta tej samej osoby.
          </LegalItem>
          <LegalItem>Przy ciężkich naruszeniach możemy pominąć ostrzeżenia i od razu zablokować konto.</LegalItem>
        </LegalList>
      </>
    ),
  },
  {
    id: 'odwolania',
    title: 'Odwołania',
    content: (
      <LegalP>
        Nie zgadzasz się z ostrzeżeniem, wyciszeniem albo blokadą? Napisz przez{' '}
        <Link href="/contact?kategoria=konto" className={LINK}>
          Kontakt, kategoria „Konto”
        </Link>
        ; formularz działa też bez logowania. Podaj nazwę konta i krótko wyjaśnij, co się stało. Każde odwołanie
        czyta człowiek z administracji. Odpowiemy w wątku na stronie Kontakt, a jeśli piszesz bez logowania, na
        podany adres e-mail.
      </LegalP>
    ),
  },
  {
    id: 'odpowiedzialnosc',
    title: 'Odpowiedzialność',
    content: (
      <LegalP>
        Gra jest projektem uczniowskim, dostępnym w stanie „takim, jaki jest”, bez gwarancji ciągłości działania.
        Nie odpowiadamy za przerwy w działaniu ani za utratę postępów z powodu awarii.
      </LegalP>
    ),
  },
  {
    id: 'zmiany-regulaminu',
    title: 'Zmiany regulaminu',
    content: (
      <LegalP>
        Regulamin może się zmienić. Datę ostatniej zmiany i listę zmian widzisz na górze tej strony. O istotnych
        zmianach powiemy w grze. Dalsza gra po zmianie oznacza, że ją akceptujesz.
      </LegalP>
    ),
  },
  {
    id: 'kontakt',
    title: 'Kontakt',
    content: (
      <LegalP>
        Pytania o regulamin wysyłaj przez stronę{' '}
        <Link href="/contact" className={LINK}>
          Kontakt
        </Link>
        .
      </LegalP>
    ),
  },
]

export default function RegulaminPage() {
  return (
    <LegalShell
      title="Regulamin"
      titleArt={ggArt('titleRules')}
      updated={LEGAL_UPDATED}
      intro="Krótko i po ludzku. Zasady, które obowiązują wszystkich na Górce."
      changes={LEGAL_CHANGES.regulamin}
      sections={SECTIONS}
      warning={
        <LegalWarning>
          Łamanie regulaminu to ostrzeżenie, wyciszenie albo ban. Od każdej kary możesz się odwołać.
        </LegalWarning>
      }
      footerLinks={[
        { href: '/privacy', label: 'Polityka prywatności' },
        { href: '/cookies', label: 'Polityka cookies' },
        { href: '/dostepnosc', label: 'Dostępność' },
      ]}
    />
  )
}
