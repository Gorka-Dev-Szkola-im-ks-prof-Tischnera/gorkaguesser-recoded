import Link from 'next/link'
import { sitePageMetadata } from '@/components/site/metadata'
import AccessibilitySettings from '@/components/AccessibilitySettings'
import { LEGAL_CHANGES, LEGAL_UPDATED } from '@/lib/legalRegistry'
import LowTimeFxSwitch from '../../_shared/LowTimeFxSwitch'
import {
  LegalItem,
  LegalList,
  LegalP,
  LegalShell,
  LegalTerm,
  LegalWarning,
  type LegalSection,
} from '../../_shared/LegalShell'
import { GAME_HOTKEY_GROUPS, GAME_HOTKEYS } from '@/lib/gameHotkeys'

/*
 * /dostepnosc: the accessibility statement, with the switches themselves on
 * the page. The hotkey table is rendered from lib/gameHotkeys.ts, the table
 * the game listens with, so it cannot drift from the keys.
 */

const LINK =
  'font-bold text-[var(--gg-link)] underline decoration-dashed underline-offset-2 hover:text-[var(--gg-pink)]'

export const metadata = sitePageMetadata({
  title: 'Deklaracja dostępności',
  description:
    'Stan dostępności GórkaGuessera: przełączniki ruchu, kontrastu i efektów, klawisze w grze i w Eksploruj, czytniki ekranu, znane ograniczenia i jak zgłosić barierę.',
  path: '/dostepnosc',
})

/** A keyboard shortcut rendered as a key cap. */
function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="mx-0.5 inline-block border-2 border-[var(--gg-edge)] bg-[var(--gg-track)] px-1.5 py-px font-mono text-[11px] font-bold text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]">
      {children}
    </kbd>
  )
}

/**
 * The game's keys, rendered from lib/gameHotkeys.ts: the same table the game
 * listens with and the in-game `?` overlay shows, so this page cannot drift
 * from what the keys actually do.
 */
function GameHotkeysTable() {
  return (
    // tabIndex: on a phone the table scrolls sideways, and a keyboard user
    // has to be able to focus the box to scroll it.
    <div
      tabIndex={0}
      role="region"
      aria-label="Tabela klawiszy"
      className="my-4 overflow-x-auto border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]"
    >
      <table className="w-full border-collapse text-left">
        <caption className="border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-3 py-2 text-left font-mono text-[11px] font-bold uppercase tracking-[2px] text-white">
          Klawisze w grze: solo, bez konta i online
        </caption>
        <thead>
          <tr className="border-b-2 border-[var(--gg-edge)]">
            <th scope="col" className="px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">Klawisz</th>
            <th scope="col" className="px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">Działanie</th>
          </tr>
        </thead>
        {GAME_HOTKEY_GROUPS.map((group) => (
          <tbody key={group}>
            <tr>
              <th scope="colgroup" colSpan={2} className="bg-[var(--gg-track)] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-ink)]">
                {group}
              </th>
            </tr>
            {GAME_HOTKEYS.filter((h) => h.group === group).map((h) => (
              <tr key={h.action} className="border-t-2 border-dashed border-[var(--gg-rule)]">
                <td className="whitespace-nowrap px-3 py-2 align-top">
                  {h.caps.map((c) => (
                    <Key key={c}>{c}</Key>
                  ))}
                </td>
                <td className="px-3 py-2 align-top font-ui text-[14px] text-[var(--gg-ink)]">
                  {h.label}
                  {h.note && <span className="text-[var(--gg-muted)]"> ({h.note})</span>}
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  )
}

const SECTIONS: LegalSection[] = [
  {
    id: 'ustawienia',
    title: 'Ustawienia dostępności',
    content: (
      <>
        <LegalP>
          Design GórkaGuessera jest celowo głośny: wszystko się przechyla, rusza i mruga. Dla części osób to
          zabawa, dla części ściana nie do przejścia. Poniższe przełączniki ściszają go bez wychodzenia ze
          strony. Działają natychmiast, zapisują się w Twojej przeglądarce i nie są nigdzie wysyłane.
        </LegalP>
        <AccessibilitySettings />
        <LegalP>
          Ustawienia obowiązują na tym urządzeniu i w tej przeglądarce. Jeśli korzystasz z GórkaGuessera także
          na telefonie, wybierz je tam osobno.
        </LegalP>
      </>
    ),
  },
  {
    id: 'przelaczniki',
    title: 'Przełączniki w grze i gdzie je znaleźć',
    content: (
      <>
        <LegalP>
          W grze wszystkie przełączniki są w <LegalTerm>Ustawieniach</LegalTerm>: zębatka „Ustawienia” w górnym pasku
          gry albo „Więcej”, a potem „Ustawienia”.
        </LegalP>
        <LegalList>
          <LegalItem>
            <LegalTerm>Mniej ruchu:</LegalTerm> tutaj (sekcja 1) i w Ustawieniach. Zatrzymuje animacje, przejścia i
            drgania w całej grze, także w trakcie rundy. Włącza się sam, gdy system ma ograniczenie animacji.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Wysoki kontrast:</LegalTerm> tutaj (sekcja 1) i w Ustawieniach. To ten sam przełącznik.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Efekt kończącego się czasu:</LegalTerm> w Ustawieniach i tuż poniżej. Wyłącza czerwoną
            winietę, drżenie i bicie serca w ostatnich sekundach rundy. Sam zegar zostaje.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Power-upy w grach online:</LegalTerm> w Ustawieniach, tylko z kontem, bo zapisują się na
            koncie. Wyłączone znaczy: nie dostajesz power-upów i nie musisz pilnować dodatkowych przycisków w
            trakcie rundy. Zasady są w{' '}
            <Link href="/regulamin#power-upy" className={LINK}>
              regulaminie
            </Link>
            .
          </LegalItem>
        </LegalList>
        <LowTimeFxSwitch />
        <LegalP>
          Motyw, ruch, kontrast i efekt czasu zapisują się w tej przeglądarce. Power-upy, „Pokazuj, że jestem online”
          i „Kto może mnie zapraszać” zapisują się na koncie, więc działają na każdym urządzeniu.
        </LegalP>
      </>
    ),
  },
  {
    id: 'stan-dostepnosci',
    title: 'Stan dostępności',
    content: (
      <>
        <LegalP>
          GórkaGuesser to projekt uczniowski i nie przeszedł formalnego audytu dostępności. Dążymy do zgodności
          ze standardem <LegalTerm>WCAG 2.1 na poziomie AA</LegalTerm>, ale{' '}
          <LegalTerm>nie deklarujemy pełnej zgodności</LegalTerm>. Poniżej opisujemy stan faktyczny, bez
          zaokrąglania w swoją stronę.
        </LegalP>
        <LegalP>Co jest zrobione:</LegalP>
        <LegalList>
          <LegalItem>Cała strona działa z klawiatury, a widoczne zaznaczenie pokazuje, gdzie jesteś.</LegalItem>
          <LegalItem>
            Na początku każdej strony jest link „Przejdź do treści”, który przeskakuje nawigację.
          </LegalItem>
          <LegalItem>
            Animacje wyłączają się automatycznie, jeśli w systemie masz ustawione ograniczenie ruchu.
          </LegalItem>
          <LegalItem>Obrazy dekoracyjne są ukryte przed czytnikami ekranu i nie zaśmiecają odczytu.</LegalItem>
          <LegalItem>Strona działa przy powiększeniu do 200% i na wąskim ekranie telefonu.</LegalItem>
          <LegalItem>Dostępny jest motyw jasny i ciemny, a ustawienia powyżej podbijają kontrast.</LegalItem>
          <LegalItem>Główne przyciski w grze mają co najmniej 44 piksele, żeby dało się w nie trafić palcem.</LegalItem>
          <LegalItem>Ważne komunikaty (wyzwania, zaproszenia, utrata połączenia) czytniki ekranu odczytują same.</LegalItem>
        </LegalList>
      </>
    ),
  },
  {
    id: 'ograniczenia',
    title: 'Znane ograniczenia',
    content: (
      <>
        <LegalP>
          Uczciwie: te elementy nie są w pełni dostępne i wiemy o tym. Wolimy to napisać, niż udawać, że
          problemu nie ma.
        </LegalP>
        <LegalList>
          <LegalItem>
            <LegalTerm>Sama rozgrywka</LegalTerm> polega na rozpoznaniu miejsca na zdjęciu panoramicznym i
            wskazaniu go na mapie. Jest to zadanie z natury wzrokowe, którego nie da się w pełni odwzorować dla
            osoby niewidomej.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Panoramy 360°</LegalTerm> nie mają opisów alternatywnych. Opis zdradzałby odpowiedź,
            więc byłby sprzeczny z zasadami gry.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Zdjęcia dodane przez graczy</LegalTerm> mogą mieć różną jakość i oświetlenie, na co nie
            mamy pełnego wpływu.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Część gier ma limit czasu.</LegalTerm> W solo możesz grać bez limitu (ustawienia partii). W
            pokoju wersus gospodarz może wyłączyć limit, poza trybem Blitz, w którym krótki zegar jest całą zasadą.
            Szybki mecz ma stały zegar, wspólny dla wszystkich.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Wyzwanie na pojedynek czeka 30 sekund</LegalTerm> i nie da się tego czasu wydłużyć. Wyzwanie,
            które przyjdzie w trakcie rundy, czeka schowane w zakładce przy lewej krawędzi ekranu.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Pinezkę z klawiatury</LegalTerm> stawiasz na środku widoku planu: najpierw przesuwasz plan
            strzałkami, potem <Key>Enter</Key>. Nie ma listy sal do wybrania zamiast mapy.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Kontrast niektórych akcentów</LegalTerm> (róż i limonka na jasnym tle) bywa poniżej
            progu 4.5:1. Ustawienie „wyższy kontrast” poprawia tekst pomocniczy, ale nie zmienia kolorów, które
            niosą znaczenie.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Rundy z blokadą ruchu</LegalTerm> (tryb „bez ruchu”) celowo nie pozwalają obracać panoramy,
            także z klawiatury.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Panoramy w Eksploruj</LegalTerm> też nie mają opisów obrazu. Strzałki przejść mają za to
            nazwy (na przykład „Korytarz” albo „Schody na P2”), które czytnik ekranu odczytuje.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Reklamy Google AdSense</LegalTerm>, także wideo w reklamie z nagrodą, to element zewnętrzny,
            nad którego dostępnością nie panujemy. Każde miejsce reklamowe jest podpisane „Reklama”, a w trakcie
            rundy reklam nie ma.
          </LegalItem>
        </LegalList>
      </>
    ),
  },
  {
    id: 'klawiatura',
    title: 'Obsługa klawiaturą',
    content: (
      <>
        <LegalList>
          <LegalItem>
            <Key>Tab</Key> i <Key>Shift</Key> + <Key>Tab</Key> przechodzą między elementami.
          </LegalItem>
          <LegalItem>
            <Key>Enter</Key> lub <Key>Spacja</Key> uruchamiają zaznaczony przycisk albo link.
          </LegalItem>
          <LegalItem>
            <Key>Esc</Key> zamyka otwarte okno modalne i wraca do miejsca, z którego zostało otwarte.
          </LegalItem>
          <LegalItem>
            Pierwszy <Key>Tab</Key> po wejściu na stronę zaznacza link „Przejdź do treści”.
          </LegalItem>
          <LegalItem>
            W grze klawisze z tabeli poniżej sterują mapą, panoramą i rundą. Nie działają, gdy piszesz w polu
            tekstowym (na przykład na czacie), a <Key>?</Key> w trakcie gry pokazuje tę samą listę. Na planie
            budynku, gdy jest zaznaczony, strzałki przesuwają widok, a <Key>Enter</Key> stawia pinezkę na środku.
          </LegalItem>
        </LegalList>
        <GameHotkeysTable />
        <LegalP>
          Powiększenie w przeglądarce (<Key>Ctrl</Key> + <Key>+</Key>, na Macu <Key>Cmd</Key> + <Key>+</Key>)
          działa niezależnie od ustawienia powyżej i można ich używać razem.
        </LegalP>
      </>
    ),
  },
  {
    id: 'eksploruj',
    title: 'Eksploruj z klawiatury',
    content: (
      <>
        <LegalP>
          W Eksploruj chodzisz po szkole od panoramy do panoramy. Każde przejście to strzałka na podłodze z nazwą
          miejsca, a strzałka poza kadrem zmienia się w zakładkę przy krawędzi ekranu, więc żadnej nie da się zgubić.
        </LegalP>
        <LegalList>
          <LegalItem>
            <Key>Tab</Key> przechodzi po strzałkach przejść.
          </LegalItem>
          <LegalItem>
            <Key>←</Key> i <Key>→</Key>, gdy strzałka jest zaznaczona, przeskakują do następnej strzałki dookoła, a
            widok obraca się do niej. Panorama nie kręci się wtedy razem z nimi.
          </LegalItem>
          <LegalItem>
            <Key>Enter</Key> albo <Key>Spacja</Key> przechodzi w wybrane miejsce. Po kroku zaznaczona jest już
            następna strzałka trasy, więc <Key>Enter</Key>, <Key>Enter</Key> prowadzi dalej.
          </LegalItem>
          <LegalItem>
            W wyszukiwarce trasy <Key>↑</Key> i <Key>↓</Key> wybierają podpowiedź, <Key>Enter</Key> ją bierze, a{' '}
            <Key>Esc</Key> czyści pole.
          </LegalItem>
        </LegalList>
      </>
    ),
  },
  {
    id: 'czytniki-ekranu',
    title: 'Czytniki ekranu',
    content: (
      <LegalList>
        <LegalItem>
          <LegalTerm>Powiadomienia.</LegalTerm> Krótkie komunikaty czytnik odczytuje uprzejmie, nie przerywając.
          Wyzwanie i zaproszenie to okno z pytaniem: dostaje fokus tylko wtedy, gdy niczego nie piszesz, więc nie
          wyrwie Ci kursora z czatu. W trakcie rundy nic nie wyskakuje, a wyzwania czekają w zakładce przy lewej
          krawędzi. Żadnych dźwięków.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Mapa.</LegalTerm> Plan budynku ma opis z nazwą budynku i piętra oraz z instrukcją: strzałki
          przesuwają, plus i minus przybliżają, <Key>Enter</Key> stawia punkt na środku. Piętra zmieniasz
          przyciskami albo klawiszami <Key>1</Key> do <Key>5</Key>.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Zegar.</LegalTerm> Gdy zostaje mało czasu, czytnik mówi to raz na rundę, bez odliczania co
          sekundę.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Wersus.</LegalTerm> Nowe wiadomości na czacie i zdobyte power-upy są odczytywane na bieżąco. Utrata
          połączenia jest ogłaszana od razu.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Eksploruj.</LegalTerm> Pasek trasy ogłasza każdy krok („Krok 2 z 5. Idź: …”) i dotarcie do celu, a
          strzałki przejść mają nazwy miejsc.
        </LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'zglaszanie',
    title: 'Zgłaszanie problemów z dostępnością',
    content: (
      <>
        <LegalP>
          Jeśli coś jest nie do użycia, napisz. Nie potrzebujemy nazwy standardu ani numeru wytycznej,
          wystarczy opis: co chciałeś zrobić, na czym się zatrzymało i z czego korzystasz (przeglądarka,
          telefon, czytnik ekranu).
        </LegalP>
        <LegalList>
          <LegalItem>
            Formularz kontaktowy, kategoria „Błąd”:{' '}
            <Link href="/contact?kategoria=blad" className={LINK}>
              /contact
            </Link>
            . Działa też bez logowania.
          </LegalItem>
          <LegalItem>Discord GórkaGuessera, link jest na stronie Kontakt.</LegalItem>
        </LegalList>
        <LegalP>
          Staramy się odpowiedzieć w ciągu 14 dni. Zgłoszenia dotyczące dostępności traktujemy priorytetowo:
          blokada dostępu do gry jest poważniejsza niż brakujący efekt wizualny.
        </LegalP>
      </>
    ),
  },
  {
    id: 'podstawa',
    title: 'Podstawa i zakres deklaracji',
    content: (
      <>
        <LegalP>
          Deklaracja obejmuje serwis GórkaGuesser i została sporządzona na podstawie samooceny przeprowadzonej
          przez zespół projektu. Nie zlecaliśmy zewnętrznego audytu ani badania z udziałem użytkowników
          korzystających z technologii wspomagających.
        </LegalP>
        <LegalP>
          GórkaGuesser jest niekomercyjnym projektem uczniowskim, nie jest podmiotem publicznym w rozumieniu
          ustawy z 4 kwietnia 2019 r. o dostępności cyfrowej stron internetowych i aplikacji mobilnych
          podmiotów publicznych, i tej deklaracji nie należy traktować jako deklaracji w rozumieniu tej ustawy.
          Publikujemy ją, bo uważamy, że każdy uczeń szkoły powinien móc zagrać.
        </LegalP>
        <LegalP>
          Deklarację sporządzono we wrześniu 2026 r., a ostatnio zaktualizowano{' '}
          <time dateTime={LEGAL_UPDATED.iso}>{LEGAL_UPDATED.label} r.</time> Aktualizujemy ją przy każdej zmianie,
          która wpływa na dostępność serwisu.
        </LegalP>
      </>
    ),
  },
]

export default function AccessibilityPage() {
  return (
    <LegalShell
      title="Deklaracja dostępności"
      updated={LEGAL_UPDATED}
      intro="Co działa, co nie działa i czym możesz dopasować interfejs do siebie."
      changes={LEGAL_CHANGES.dostepnosc}
      sections={SECTIONS}
      warning={
        <LegalWarning>
          Coś jest nie do użycia? Napisz przez /contact, kategoria „Błąd”. Zgłoszenia o dostępności naprawiamy w
          pierwszej kolejności.
        </LegalWarning>
      }
      footerLinks={[
        { href: '/privacy', label: 'Polityka prywatności' },
        { href: '/cookies', label: 'Polityka cookies' },
        { href: '/regulamin', label: 'Regulamin' },
      ]}
    />
  )
}
