import Link from 'next/link'
import { sitePageMetadata } from '@/components/site/metadata'
import { BRAND_LICENSE_ALLOWED, BRAND_LICENSE_FORBIDDEN } from '@/lib/brandKit'
import { MAP_PIXELS_PER_METER, MAP_SIZE_PX, floorLabel, type Building } from '@/lib/constants'
import { mappedFloors, plural } from '@/lib/mapCoverage'
import { ExternalLink, GUIDE_LINK, GuideH3, WARNING_LINK, guideFooterLinks } from '../../_shared/GuideParts'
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
 * /o-nas: who makes the game, why, where the photos come from, how it works
 * inside and how to help. The brand rules are read from lib/brandKit.ts, the
 * same lists the downloadable brand kit's licence file is built from.
 */

export const metadata = sitePageMetadata({
  title: 'O projekcie',
  description:
    'Kto robi GórkaGuessera i po co: uczniowski projekt o Szkole Górki, skąd się biorą zdjęcia 360°, jak gra działa od środka, jak pomóc i zasady korzystania z logo.',
  path: '/o-nas',
})

// The project's Patreon, the same link the maintenance page carries.
const PATREON_URL = 'https://www.patreon.com/ReimaginedPixel'

const MAIN: Building = 'WF-1'
const FLOORS_MAIN = mappedFloors(MAIN)
const FLOOR_RANGE = `od ${floorLabel(MAIN, FLOORS_MAIN[0])} do ${floorLabel(MAIN, FLOORS_MAIN[FLOORS_MAIN.length - 1])}`

/** "Pisanie ... szkolne." as a list item: first letter down, final stop off. */
function asListItem(line: string): string {
  return line.charAt(0).toLowerCase() + line.slice(1).replace(/\.$/, '')
}

const SECTIONS: LegalSection[] = [
  {
    id: 'kto',
    title: 'Kto za tym stoi',
    content: (
      <>
        <LegalP>
          Grę prowadzi Górka Dev, zespół uczniów Szkoły Górki. Pierwszą wersję napisał ReimaginedPixel, który dziś
          opiekuje się projektem. W 2026 roku gra została przepisana od zera, a od tamtej pory co kilka tygodni
          dochodzi coś nowego. Historię wersji znajdziesz w{' '}
          <Link href="/changelog" className={GUIDE_LINK}>
            Nowościach
          </Link>
          .
        </LegalP>
        <LegalP>
          Projekt należy do szkoły, a nie do jednej osoby. Kto kończy szkołę, przekazuje dostęp do serwera, bazy
          danych i reszty następnej osobie z Górka Dev, żeby gra nie zniknęła razem z rocznikiem.
        </LegalP>
        <LegalP>
          Kod gry jest na otwartej licencji MIT, a logo, maskotka i inne grafiki mają własną licencję, opisaną niżej.
        </LegalP>
        {/* OWNER: add the GitHub repository link here once the repository is public. */}
      </>
    ),
  },
  {
    id: 'po-co',
    title: 'Po co to wszystko',
    content: (
      <>
        <LegalP>
          Pomysł jest prosty: GeoGuessr, tylko zamiast całego świata jedna szkoła. Kto chodzi do niej od lat, może
          sprawdzić, czy naprawdę zna każdy korytarz. Kto jest nowy, uczy się budynku, zanim zgubi się w drodze na
          lekcję. Dlatego spacer po szkole w trybie{' '}
          <Link href="/lern-map" className={GUIDE_LINK}>
            Eksploruj
          </Link>{' '}
          działa bez konta: jest pomyślany właśnie dla kogoś, kto szuka swojej sali.
        </LegalP>
        <LegalP>
          Do tego dochodzi zwykła frajda z grania ze znajomymi: mecze online, pojedynki, klasy rywalizujące ze sobą i
          sezony z karnetem. Wszystko za darmo i bez płacenia prawdziwymi pieniędzmi w grze. Jak to wygląda w
          praktyce, opisujemy w{' '}
          <Link href="/tryby" className={GUIDE_LINK}>
            trybach gry
          </Link>
          .
        </LegalP>
      </>
    ),
  },
  {
    id: 'zdjecia',
    title: 'Skąd się biorą zdjęcia 360°',
    content: (
      <>
        <LegalP>
          Każda runda to jedno zdjęcie sferyczne, czyli panorama, która pokazuje wszystko dookoła punktu, gdzie stał
          aparat. Zapisuje się ją jako płaski obraz w proporcjach 2:1, a gra zawija go z powrotem w kulę, po której się
          rozglądasz.
        </LegalP>
        <GuideH3>Zdjęcia od administracji</GuideH3>
        <LegalP>
          Administratorzy i moderatorzy wgrywają panoramy w panelu gry. Po wgraniu klikają miejsce na planie,
          wybierają piętro i zapisują. Ten punkt na planie to odpowiedź, z którą porównujemy Twoją pinezkę. Kilka
          panoram ma zapisane więcej niż jedno dobre piętro.
        </LegalP>
        <GuideH3>Zdjęcia od graczy</GuideH3>
        <LegalP>
          Każda osoba z kontem może zaproponować swoje miejsce przez{' '}
          <Link href="/submit-location" className={GUIDE_LINK}>
            „Dodaj lokację”
          </Link>
          . Zdjęcie robi się telefonem, na przykład darmową aplikacją Polycam w trybie 360°: stajesz na środku i
          powoli obracasz się dookoła. Potem eksportujesz obraz jako JPG, PNG albo WEBP, wgrywasz go, zaznaczasz
          miejsce i piętro na planie i nadajesz mu nazwę. Zgłoszenie trafia do moderacji i pojawia się w grze dopiero
          po akceptacji.
        </LegalP>
        <GuideH3>Spacer i kierunki</GuideH3>
        <LegalP>
          Żeby w Eksploruj dało się chodzić, administratorzy ustawiają, w którą stronę patrzy każde zdjęcie, i łączą
          sąsiednie panoramy w narzędziu „Połączenia”. Narzędzie samo proponuje przejścia, które nie przechodzą przez
          ścianę, a strzałki na podłodze ustawia się tak, żeby wskazywały drzwi.
        </LegalP>
      </>
    ),
  },
  {
    id: 'od-srodka',
    title: 'Jak to działa od środka',
    content: (
      <>
        <LegalP>
          Plan szkoły to {FLOORS_MAIN.length} {plural(FLOORS_MAIN.length, 'piętro', 'piętra', 'pięter')} głównego
          budynku, {FLOOR_RANGE}, odrysowanych z planów budynku do warstw: sale, ściany, drzwi, schody i podpisy.
          Wszystkie piętra leżą w jednej siatce {MAP_SIZE_PX} na {MAP_SIZE_PX} pikseli, gdzie {MAP_PIXELS_PER_METER}{' '}
          pikseli to metr, i w tej siatce zapisane są miejsca wszystkich zdjęć.
        </LegalP>
        <LegalP>
          Punkty zawsze liczy serwer. Prawdziwe miejsce zdjęcia nigdy nie trafia do przeglądarki przed strzałem, a
          adres zdjęcia w rundzie to zaszyfrowany klucz, który nie zdradza, które to zdjęcie, i po kilku godzinach
          wygasa. Dlatego nie da się podejrzeć odpowiedzi w narzędziach przeglądarki. Telefony dostają mniejsze kopie
          panoram, żeby nie ładować ogromnych plików przez komórkowy internet.
        </LegalP>
        <LegalP>
          Gra działa na Next.js i PostgreSQL, mecze online na żywo idą przez Socket.io, a serwer stoi na Railway. To
          właśnie ten serwer kosztuje co miesiąc.
        </LegalP>
      </>
    ),
  },
  {
    id: 'pomoc',
    title: 'Jak możesz pomóc',
    content: (
      <LegalList>
        <LegalItem>
          <LegalTerm>Discord.</LegalTerm> Tam są pierwsze informacje o sezonach, tam zbieramy pomysły i tam najszybciej
          nas złapiesz. <ExternalLink href="/discord">Dołącz do Discorda</ExternalLink>.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Patreon.</LegalTerm> Serwer kosztuje co miesiąc. Każde wsparcie na{' '}
          <ExternalLink href={PATREON_URL}>Patreonie</ExternalLink> idzie na serwer. To dobrowolna wpłata, a nie zakup:
          w grze nic za nią nie dostajesz i niczego nie tracisz bez niej.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Nowe miejsca.</LegalTerm> Brakuje Twojego ulubionego kąta szkoły? Zrób panoramę i wyślij ją przez{' '}
          <Link href="/submit-location" className={GUIDE_LINK}>
            „Dodaj lokację”
          </Link>
          .
        </LegalItem>
        <LegalItem>
          <LegalTerm>Błędy.</LegalTerm> Coś nie działa?{' '}
          <Link href="/contact" className={GUIDE_LINK}>
            Napisz, co się stało
          </Link>
          . Za potwierdzone zgłoszenie w grze jest odznaka Łowca bugów.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Dołącz do Górka Dev.</LegalTerm> Programujesz, rysujesz albo robisz zdjęcia? Odezwij się na
          Discordzie.
        </LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'marka',
    title: 'Logo, maskotka i grafiki',
    content: (
      <>
        <LegalP>
          Logo, znaki, ikony, maskotka i grafiki GórkaGuessera należą do jego twórców. Możesz z nich korzystać na
          tych zasadach:
        </LegalP>
        <GuideH3>Możesz</GuideH3>
        <LegalList>
          {BRAND_LICENSE_ALLOWED.map((line) => (
            <LegalItem key={line}>{asListItem(line)}</LegalItem>
          ))}
        </LegalList>
        <GuideH3>Nie możesz</GuideH3>
        <LegalList>
          {BRAND_LICENSE_FORBIDDEN.map((line) => (
            <LegalItem key={line}>{asListItem(line)}</LegalItem>
          ))}
        </LegalList>
        <LegalP>
          Font Zupiter, którym piszemy nagłówki, jest w domenie publicznej (CC0), a kolorów marki możesz swobodnie
          używać w materiałach o grze. Grafiki udostępniamy „tak jak są” i możemy zmienić te zasady. Pliki do
          pobrania i pełną licencję znajdziesz w{' '}
          <Link href="/branding#licencja" className={GUIDE_LINK}>
            materiałach marki
          </Link>
          . O inne użycie, współpracę albo zgodę na merch zapytaj przez{' '}
          <Link href="/contact" className={GUIDE_LINK}>
            kontakt
          </Link>
          .
        </LegalP>
      </>
    ),
  },
]

export default function ONasPage() {
  return (
    <LegalShell
      title="O projekcie"
      intro="GórkaGuesser to uczniowski projekt: gra w przeglądarce o jednej szkole, Szkole Górki, robiona przez jej uczniów. Tu piszemy, kto za nią stoi, po co powstała, skąd biorą się zdjęcia i jak możesz pomóc."
      sections={SECTIONS}
      warning={
        <LegalWarning>
          Chcesz pogadać z ekipą? Jesteśmy na{' '}
          <ExternalLink href="/discord" className={WARNING_LINK}>
            Discordzie
          </ExternalLink>
          . Pytania o samą grę zbiera{' '}
          <Link href="/faq" className={WARNING_LINK}>
            FAQ
          </Link>
          .
        </LegalWarning>
      }
      footerLinks={guideFooterLinks('/o-nas')}
    />
  )
}
