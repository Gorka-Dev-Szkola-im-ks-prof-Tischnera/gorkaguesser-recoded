import type { Metadata } from 'next'
import AccessibilitySettings from '@/components/AccessibilitySettings'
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
  title: 'Deklaracja dostępności',
  description:
    'Stan dostępności GórkaGuessera, znane ograniczenia, obsługa klawiaturą oraz ustawienia, którymi możesz dopasować interfejs do siebie.',
  alternates: { canonical: '/dostepnosc' },
}

/** A keyboard shortcut rendered as a key cap. */
function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="mx-0.5 inline-block border-2 border-[var(--gg-edge)] bg-[var(--gg-track)] px-1.5 py-px font-mono text-[11px] font-bold text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]">
      {children}
    </kbd>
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
            <LegalTerm>Część gier ma limit czasu.</LegalTerm> W trybie solo można go zmienić w ustawieniach
            partii; w pojedynkach 1v1 limit jest wspólny dla obu graczy i nie da się go wyłączyć.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Kontrast niektórych akcentów</LegalTerm> (róż i limonka na jasnym tle) bywa poniżej
            progu 4.5:1. Ustawienie „wyższy kontrast” poprawia tekst pomocniczy, ale nie zmienia kolorów, które
            niosą znaczenie.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Obrót panoramy z klawiatury</LegalTerm> działa tylko w trybie pełnoekranowym. Poza nim
            panoramę obraca się myszą albo palcem.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Reklamy Google AdSense</LegalTerm> to element zewnętrzny, nad którego dostępnością nie
            panujemy.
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
            W panoramie strzałki obracają widok, gdy podgląd jest w trybie pełnoekranowym.
          </LegalItem>
        </LegalList>
        <LegalP>
          Powiększenie w przeglądarce (<Key>Ctrl</Key> + <Key>+</Key>, na Macu <Key>Cmd</Key> + <Key>+</Key>)
          działa niezależnie od ustawienia powyżej i można ich używać razem.
        </LegalP>
      </>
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
            Formularz kontaktowy w aplikacji:{' '}
            <a href="/contact" className={LINK}>
              /contact
            </a>
            .
          </LegalItem>
          <LegalItem>Kanał zgłoszeń na szkolnym Discordzie.</LegalItem>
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
          Deklarację sporządzono we wrześniu 2026 r. Będzie aktualizowana przy każdej zmianie, która wpływa na
          dostępność serwisu.
        </LegalP>
      </>
    ),
  },
]

export default function AccessibilityPage() {
  return (
    <LegalShell
      title="Deklaracja dostępności"
      updated="wrzesień 2026"
      intro="Co działa, co nie działa i czym możesz dopasować interfejs do siebie."
      sections={SECTIONS}
      warning={
        <LegalWarning>
          Coś jest nie do użycia? Napisz przez /contact. Zgłoszenia o dostępności naprawiamy w pierwszej
          kolejności.
        </LegalWarning>
      }
      footerLinks={[
        { href: '/privacy', label: 'Polityka prywatności' },
        { href: '/cookies', label: 'Polityka cookies' },
        { href: '/regulamin', label: 'Regulamin' },
        { href: '/terms', label: 'Warunki korzystania' },
      ]}
    />
  )
}
