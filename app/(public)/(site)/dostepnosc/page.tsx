import Link from 'next/link'
import { GameKeys } from '@/components/site/GameKeys'
import { LegalPage } from '@/components/site/LegalPage'
import { sitePageMetadata } from '@/components/site/metadata'
import { DISCORD, SETTINGS } from '@/components/site/pages'
import { Away, type Part } from '@/components/site/parts'
import { Switches } from '@/components/site/Switches'
import { LEGAL_CHANGES, LEGAL_UPDATED } from '@/lib/legalRegistry'

/*
 * What works, what does not, and the switches themselves. Nothing here may be rounded up: a sentence that stops being true in the code goes to
 * "Znane ograniczenia" or away. The keys come from lib/gameHotkeys.ts.
 */

export const metadata = sitePageMetadata({
  title: 'Deklaracja dostępności',
  description:
    'Stan dostępności GórkaGuessera: przełączniki ruchu, kontrastu, dźwięku i efektów, klawisze w grze i w Eksploruj, czytniki ekranu, znane ograniczenia i jak zgłosić barierę.',
  path: '/dostepnosc',
})

const PARTS: Part[] = [
  {
    id: 'ustawienia',
    name: 'Ustawienia dostępności',
    content: (
      <>
        <p>Design GórkaGuessera jest celowo głośny: wszystko się przechyla, rusza i mruga. Dla części osób to zabawa, dla części ściana nie do przejścia. Poniższe przełączniki ściszają go bez wychodzenia ze strony. Działają natychmiast, zapisują się w Twojej przeglądarce i nie są nigdzie wysyłane.</p>
        <Switches />
        <p>Ustawienia obowiązują na tym urządzeniu i w tej przeglądarce. Jeśli korzystasz z GórkaGuessera także na telefonie, wybierz je tam osobno.</p>
      </>
    ),
  },
  {
    id: 'przelaczniki',
    name: 'Przełączniki w grze i gdzie je znaleźć',
    content: (
      <>
        <p>W grze wszystkie przełączniki są w <Link href={SETTINGS}>Ustawieniach</Link>: otwórz swój profil, a potem „Ustawienia”. Bez konta masz je tutaj, w części 1.</p>
        <ul>
          <li><b>Mniej ruchu:</b> tutaj i w Ustawieniach. Zatrzymuje animacje, przejścia i drgania w całej grze, także w trakcie rundy. Włącza się sam, gdy system ma ograniczenie animacji.</li>
          <li><b>Wysoki kontrast:</b> tutaj i w Ustawieniach. To ten sam przełącznik.</li>
          <li><b>Efekt kończącego się czasu:</b> tutaj i w Ustawieniach. Wyłącza czerwone brzegi, drżenie i bicie serca w ostatnich sekundach rundy. Sam zegar zostaje.</li>
          <li><b>Dźwięki gry:</b> tutaj, w Ustawieniach (tam jest też głośność) i w oknie „Opuścić grę?” w trakcie rundy.</li>
          <li><b>Power-upy w grach online:</b> w Ustawieniach, tylko z kontem, bo zapisują się na koncie. Wyłączone znaczy: nie dostajesz power-upów i nie musisz pilnować dodatkowych przycisków w trakcie rundy. Zasady są w <Link href="/regulamin#power-upy">regulaminie</Link>.</li>
        </ul>
        <p>Ruch, kontrast, powiększenie, dźwięki i efekt czasu zapisują się w tej przeglądarce. Power-upy, „Pokazuj, że jestem online” i „Kto może mnie zapraszać” zapisują się na koncie, więc działają na każdym urządzeniu.</p>
      </>
    ),
  },
  {
    id: 'stan-dostepnosci',
    name: 'Stan dostępności',
    content: (
      <>
        <p>GórkaGuesser to projekt uczniowski i nie przeszedł formalnego audytu dostępności. Dążymy do zgodności ze standardem <b>WCAG 2.1 na poziomie AA</b>, ale <b>nie deklarujemy pełnej zgodności</b>. Poniżej opisujemy stan faktyczny, bez zaokrąglania w swoją stronę.</p>
        <p>Co jest zrobione:</p>
        <ul>
          <li>Cała strona działa z klawiatury, a widoczne zaznaczenie pokazuje, gdzie jesteś.</li>
          <li>Na początku każdej strony jest link „Przejdź do treści”, który przeskakuje nawigację.</li>
          <li>Animacje wyłączają się automatycznie, jeśli w systemie masz ustawione ograniczenie ruchu.</li>
          <li>Obrazy dekoracyjne są ukryte przed czytnikami ekranu i nie zaśmiecają odczytu.</li>
          <li>Strona działa przy powiększeniu do 200% i na wąskim ekranie telefonu.</li>
          <li>Przełączniki powyżej podbijają kontrast, prostują układ i powiększają interfejs.</li>
          <li>Główne przyciski w grze mają co najmniej 44 piksele, żeby dało się w nie trafić palcem.</li>
          <li>Ważne komunikaty (wyzwania, zaproszenia, utrata połączenia) czytniki ekranu odczytują same.</li>
          <li>Dźwięk nigdy nie niesie informacji sam: to, co słychać, widać też na ekranie.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'ograniczenia',
    name: 'Znane ograniczenia',
    content: (
      <>
        <p>Uczciwie: te elementy nie są w pełni dostępne i wiemy o tym. Wolimy to napisać, niż udawać, że problemu nie ma.</p>
        <ul>
          <li><b>Sama rozgrywka</b> polega na rozpoznaniu miejsca na zdjęciu panoramicznym i wskazaniu go na mapie. Jest to zadanie z natury wzrokowe, którego nie da się w pełni odwzorować dla osoby niewidomej.</li>
          <li><b>Panoramy 360°</b> nie mają opisów alternatywnych. Opis zdradzałby odpowiedź, więc byłby sprzeczny z zasadami gry.</li>
          <li><b>Zdjęcia dodane przez graczy</b> mogą mieć różną jakość i oświetlenie, na co nie mamy pełnego wpływu.</li>
          <li><b>Część gier ma limit czasu.</b> W solo możesz grać bez limitu (ustawienia partii). W pokoju Versus gospodarz może wyłączyć limit, poza trybem Blitz, w którym krótki zegar jest całą zasadą. Szybki mecz ma stały zegar, wspólny dla wszystkich.</li>
          <li><b>Wyzwanie na pojedynek czeka 30 sekund</b> i nie da się tego czasu wydłużyć. Wyzwanie, które przyjdzie w trakcie rundy, czeka schowane w zakładce przy lewej krawędzi ekranu.</li>
          <li><b>Pinezkę z klawiatury</b> stawiasz na środku widoku planu: najpierw przesuwasz plan strzałkami, potem <kbd>Enter</kbd>.</li>
          <li><b>Kontrast niektórych akcentów</b> (róż i limonka na jasnym tle) bywa poniżej progu 4.5:1. Ustawienie „Wysoki kontrast” poprawia tekst pomocniczy, ale nie zmienia kolorów, które niosą znaczenie.</li>
          <li><b>Rundy z blokadą ruchu</b> (utrudnienie „Bez ruchu”) celowo nie pozwalają obracać panoramy, także z klawiatury.</li>
          <li><b>Panoramy w Eksploruj</b> też nie mają opisów obrazu. Strzałki przejść mają za to nazwy (na przykład „Korytarz” albo „Schody na P2”), które czytnik ekranu odczytuje.</li>
          <li><b>Reklamy Google AdSense</b>, także wideo w reklamie z nagrodą, to element zewnętrzny, nad którego dostępnością nie panujemy. Każde miejsce reklamowe jest podpisane „Reklama”, a w trakcie rundy reklam nie ma.</li>
        </ul>
        <h3>Czego jeszcze nie ma</h3>
        <ul>
          <li><b>Prostego kroju pisma.</b> Nagłówki i przyciski są pisane ozdobnymi wersalikami, a przełącznika, który by je zamienił, na razie brak.</li>
          <li><b>Ciemnego i jasnego wyglądu.</b> Jest jeden: ciemne tło i jasne kartki.</li>
          <li><b>Listy sal</b> do wybrania zamiast stawiania pinezki na mapie.</li>
          <li><b>Czytania czatu na telefonie w trakcie meczu</b>, gdy czat jest zwinięty. Nowe wiadomości czytnik odczyta dopiero po otwarciu czatu.</li>
          <li><b>Ustawień dostępności na koncie.</b> Każda przeglądarka pamięta swoje.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'klawiatura',
    name: 'Obsługa klawiaturą',
    content: (
      <>
        <ul>
          <li><kbd>Tab</kbd> i <kbd>Shift</kbd> + <kbd>Tab</kbd> przechodzą między elementami.</li>
          <li><kbd>Enter</kbd> lub <kbd>Spacja</kbd> uruchamiają zaznaczony przycisk albo link.</li>
          <li><kbd>Esc</kbd> zamyka otwarte okno modalne i wraca do miejsca, z którego zostało otwarte.</li>
          <li>Pierwszy <kbd>Tab</kbd> po wejściu na stronę zaznacza link „Przejdź do treści”.</li>
          <li>W grze klawisze z tabeli poniżej sterują mapą, panoramą i rundą. Nie działają, gdy piszesz w polu tekstowym (na przykład na czacie), a <kbd>?</kbd> w trakcie gry pokazuje tę samą listę. Na planie budynku, gdy jest zaznaczony, strzałki przesuwają widok, a <kbd>Enter</kbd> stawia pinezkę na środku.</li>
        </ul>
        <GameKeys />
        <p>Powiększenie w przeglądarce (<kbd>Ctrl</kbd> + <kbd>+</kbd>, na Macu <kbd>Cmd</kbd> + <kbd>+</kbd>) działa niezależnie od ustawienia powyżej i można ich używać razem.</p>
      </>
    ),
  },
  {
    id: 'eksploruj',
    name: 'Eksploruj z klawiatury',
    content: (
      <>
        <p>W Eksploruj chodzisz po szkole od panoramy do panoramy. Każde przejście to strzałka na podłodze z nazwą miejsca, a strzałka poza kadrem zmienia się w zakładkę przy krawędzi ekranu, więc żadnej nie da się zgubić.</p>
        <ul>
          <li><kbd>Tab</kbd> przechodzi po strzałkach przejść.</li>
          <li><kbd>←</kbd> i <kbd>→</kbd>, gdy strzałka jest zaznaczona, przeskakują do następnej strzałki dookoła, a widok obraca się do niej. Panorama nie kręci się wtedy razem z nimi.</li>
          <li><kbd>Enter</kbd> albo <kbd>Spacja</kbd> przechodzi w wybrane miejsce. Po kroku zaznaczona jest już następna strzałka trasy, więc <kbd>Enter</kbd>, <kbd>Enter</kbd> prowadzi dalej.</li>
          <li>W wyszukiwarce trasy <kbd>↑</kbd> i <kbd>↓</kbd> wybierają podpowiedź, <kbd>Enter</kbd> ją bierze, a <kbd>Esc</kbd> czyści pole.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'czytniki-ekranu',
    name: 'Czytniki ekranu',
    content: (
      <ul>
        <li><b>Powiadomienia.</b> Krótkie komunikaty czytnik odczytuje uprzejmie, nie przerywając, a błędy od razu. Wyzwanie i zaproszenie to okno z pytaniem: dostaje fokus tylko wtedy, gdy nic innego nie jest zaznaczone, więc nie wyrwie Ci kursora z czatu. W trakcie rundy nic nie wyskakuje, a wyzwania czekają w zakładce przy lewej krawędzi.</li>
        <li><b>Mapa.</b> Plan budynku ma opis z nazwą budynku i piętra oraz z instrukcją: strzałki przesuwają, plus i minus przybliżają, <kbd>Enter</kbd> stawia punkt na środku. Piętra zmieniasz przyciskami albo klawiszami <kbd>1</kbd> do <kbd>5</kbd>.</li>
        <li><b>Zegar.</b> W solo czytnik mówi raz na rundę, że kończy się czas, bez odliczania co sekundę. Gra bez konta nie ma zegara. W meczu Versus zegar ma etykietę z pozostałym czasem, ale sam się nie odzywa.</li>
        <li><b>Versus.</b> Nowe wiadomości na otwartym czacie i zdobyte power-upy są odczytywane na bieżąco. Utrata połączenia jest ogłaszana od razu.</li>
        <li><b>Eksploruj.</b> Pasek trasy ogłasza każdy krok („Krok 2 z 5. Idź: …”) i dotarcie do celu, a strzałki przejść mają nazwy miejsc.</li>
      </ul>
    ),
  },
  {
    id: 'zglaszanie',
    name: 'Zgłaszanie problemów z dostępnością',
    content: (
      <>
        <p>Jeśli coś jest nie do użycia, napisz. Nie potrzebujemy nazwy standardu ani numeru wytycznej, wystarczy opis: co chciałeś zrobić, na czym się zatrzymało i z czego korzystasz (przeglądarka, telefon, czytnik ekranu).</p>
        <ul>
          <li>Formularz kontaktowy, kategoria „Błąd”: <Link href="/contact?kategoria=blad">/contact</Link>. Działa też bez logowania.</li>
          <li><Away href={DISCORD}>Discord GórkaGuessera</Away>.</li>
        </ul>
        <p>Staramy się odpowiedzieć w ciągu 14 dni. Zgłoszenia dotyczące dostępności traktujemy priorytetowo: blokada dostępu do gry jest poważniejsza niż brakujący efekt wizualny.</p>
      </>
    ),
  },
  {
    id: 'podstawa',
    name: 'Podstawa i zakres deklaracji',
    content: (
      <>
        <p>Deklaracja obejmuje serwis GórkaGuesser i została sporządzona na podstawie samooceny przeprowadzonej przez zespół projektu. Nie zlecaliśmy zewnętrznego audytu ani badania z udziałem użytkowników korzystających z technologii wspomagających.</p>
        <p>GórkaGuesser jest niekomercyjnym projektem uczniowskim, nie jest podmiotem publicznym w rozumieniu ustawy z 4 kwietnia 2019 r. o dostępności cyfrowej stron internetowych i aplikacji mobilnych podmiotów publicznych, i tej deklaracji nie należy traktować jako deklaracji w rozumieniu tej ustawy. Publikujemy ją, bo uważamy, że każdy uczeń szkoły powinien móc zagrać.</p>
        <p>Deklarację sporządzono we wrześniu 2026 r., a ostatnio zaktualizowano <time dateTime={LEGAL_UPDATED.iso}>{LEGAL_UPDATED.label} r.</time> Aktualizujemy ją przy każdej zmianie, która wpływa na dostępność serwisu.</p>
      </>
    ),
  },
]

export default function AccessibilityPage() {
  return <LegalPage page="access" changes={LEGAL_CHANGES.dostepnosc} parts={PARTS} />
}
