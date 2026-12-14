import Link from 'next/link'
import { sitePageMetadata } from '@/components/site/metadata'
import { GRADE_THRESHOLDS, gameGrade } from '@/features/game/grade'
import {
  COINS_PER_SCORE_POINT,
  MAP_PIXELS_PER_METER,
  MAX_ROUND_SCORE,
  MAX_SCORE_DISTANCE_PX,
  ROUNDS_PER_GAME,
  XP_PER_COIN,
  floorLabel,
  type Building,
} from '@/lib/constants'
import { DAILY_GEM_MILESTONE, DAILY_MILESTONE_GEMS, DAILY_STREAK_BONUS_CAP_PCT, DAILY_STREAK_BONUS_PER_DAY } from '@/lib/dailyChest'
import {
  DEFAULT_SETTINGS,
  MODIFIERS,
  calcGemsBoostFromRestriction,
  calcGemsBoostFromTime,
  type ModifierKey,
} from '@/lib/gameSettings'
import { mappedFloors, plural } from '@/lib/mapCoverage'
import { PERFECT_RADIUS_PX, PERFECT_RADIUS_TIGHT_PX, calculateRoundScore, coinsFromScore } from '@/lib/scoreUtils'
import { GameHotkeysTable, Key } from '../../_shared/GameHotkeys'
import {
  ExternalLink,
  GUIDE_LINK,
  GuideH3,
  GuideStep,
  GuideSteps,
  GuideTable,
  WARNING_LINK,
  guideFooterLinks,
  pct,
  plNumber,
} from '../../_shared/GuideParts'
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
 * /jak-grac: the player's guide, from the round to the scoring, the solo
 * settings, the map, the keys and the low-time effect.
 *
 * Every number on the page is read from the module the game itself scores
 * with (lib/constants, lib/scoreUtils, lib/gameSettings, features/game/grade,
 * lib/dailyChest), so a balance change updates the guide. The few that live
 * only in a client component or in the shop seed are spelled out below with
 * the file they come from.
 */

export const metadata = sitePageMetadata({
  title: 'Jak grać',
  description:
    'Poradnik GórkaGuessera: jak wygląda runda, jak liczone są punkty, ustawienia gry solo, plan szkoły, skróty klawiszowe, porady i najczęstsze błędy.',
  path: '/jak-grac',
})

// From the solo settings modal (features/game/SoloSettingsModal.tsx, a client
// component): the round counts and time limits a player can pick.
const SOLO_ROUND_OPTIONS = [1, 3, 5, 7, 10]
// From the shop seed (prisma/shopSeed.ts): how long an XP or coins boost runs.
const BOOST_MINUTES = 20
// From components/gg/GGLowTimeFx.tsx (lowTimeThreshold, a client module): the
// effect starts 10 s before the end, or in the last third of a short round.
const LOW_TIME_MAX_S = 10
const HEARTBEAT_S = 3

// The main school building; its floors are the P1 to P5 tabs on the map.
// Built from mapCoverage rather than its floorRange(), which joins with a dash.
const MAIN: Building = 'WF-1'
const FLOORS_MAIN = mappedFloors(MAIN)
const FIRST_FLOOR = floorLabel(MAIN, FLOORS_MAIN[0])
const LAST_FLOOR = floorLabel(MAIN, FLOORS_MAIN[FLOORS_MAIN.length - 1])
const FLOOR_WORD = plural(FLOORS_MAIN.length, 'piętro', 'piętra', 'pięter')

const PERFECT_M = PERFECT_RADIUS_PX / MAP_PIXELS_PER_METER
const POINTS_PER_METER = (MAX_ROUND_SCORE / MAX_SCORE_DISTANCE_PX) * MAP_PIXELS_PER_METER
const ZERO_AT_M = (MAX_SCORE_DISTANCE_PX + PERFECT_RADIUS_PX) / MAP_PIXELS_PER_METER
const POINTS_PER_COIN = Math.round(1 / COINS_PER_SCORE_POINT)
const FULL_GAME = ROUNDS_PER_GAME * MAX_ROUND_SCORE

/** The score for a miss of `m` metres on the right floor, from the real curve. */
function scoreAt(m: number): number {
  return calculateRoundScore(1, 0, 0, 1, m * MAP_PIXELS_PER_METER, 0).score
}

const SCORE_ROWS: [string, string][] = [
  [`do ${plNumber(PERFECT_M)} m`, String(MAX_ROUND_SCORE)],
  ...[2, 5, 10, 15].map((m): [string, string] => [`${m} m`, String(scoreAt(m))]),
  [`około ${Math.floor(ZERO_AT_M)} m i więcej`, '0'],
]

const GRADES = GRADE_THRESHOLDS.filter((t) => t.min > 0).map((t) => ({
  grade: t.grade,
  share: pct(t.min),
  perRound: Math.round(t.min * MAX_ROUND_SCORE),
  label: gameGrade(t.min * MAX_ROUND_SCORE, 1).label,
}))
const LOWEST = GRADE_THRESHOLDS[GRADE_THRESHOLDS.length - 1].grade
const LOWEST_LABEL = gameGrade(0, 1).label

const RESTRICTIONS = [
  { key: 'none', label: 'Standard', note: 'bez ograniczeń' },
  { key: 'no_zoom', label: 'Bez zoomu', note: 'nie przybliżysz zdjęcia' },
  { key: 'no_move', label: 'Nie ruszaj się', note: 'nie obrócisz kamery' },
  { key: 'no_move_no_zoom', label: 'Hardcore', note: 'ani ruchu, ani zoomu' },
].map((r) => ({ ...r, gems: pct(calcGemsBoostFromRestriction(r.key)) }))

/** A fuller line than the one-word description the settings modal shows. */
const MODIFIER_NOTES: Record<ModifierKey, string> = {
  pixelated: 'obraz podzielony na duże piksele',
  grayscale: 'panorama bez kolorów',
  cropped_view: 'widać tylko wycinek panoramy',
  zoomed_in: 'mocno przybliżony widok',
  fog_of_war: 'widoczny jest tylko środek',
  mirror: 'panorama odbita w poziomie, lewa strona jest prawą',
  tighter_guess: `strefa pełnych ${MAX_ROUND_SCORE} punktów zwęża się z ${PERFECT_RADIUS_PX} do ${PERFECT_RADIUS_TIGHT_PX} pikseli`,
  inverted: 'odwrócone kolory',
}
const MODIFIER_LIST = (Object.keys(MODIFIERS) as ModifierKey[])
  .map((key) => ({ key, ...MODIFIERS[key] }))
  .sort((a, b) => a.xpBoost - b.xpBoost)

const GEMS_15 = pct(calcGemsBoostFromTime(15))
const GEMS_30 = pct(calcGemsBoostFromTime(30))
const HARDCORE = pct(calcGemsBoostFromRestriction('no_move_no_zoom'))

const SECTIONS: LegalSection[] = [
  {
    id: 'runda',
    title: 'Runda krok po kroku',
    content: (
      <>
        <GuideSteps>
          <GuideStep n={1}>
            Dostajesz zdjęcie 360° z jakiegoś miejsca w szkole. Przeciągnij palcem albo myszką, żeby się rozejrzeć,
            i przybliż to, co ciekawe: numer sali, plakat, gablotę, kaloryfer.
          </GuideStep>
          <GuideStep n={2}>
            Otwierasz mapę przyciskiem <LegalTerm>Mapa</LegalTerm> albo klawiszem <Key>M</Key> lub <Key>Tab</Key>. To
            plan głównego budynku szkoły: {FLOORS_MAIN.length} {FLOOR_WORD}, od {FIRST_FLOOR} do {LAST_FLOOR}.
          </GuideStep>
          <GuideStep n={3}>
            Wybierasz piętro i stukasz w plan tam, gdzie Twoim zdaniem stał aparat. Pinezkę możesz przesuwać, dopóki
            nie zgadniesz.
          </GuideStep>
          <GuideStep n={4}>
            Klikasz <LegalTerm>Zgadnij</LegalTerm> albo wciskasz <Key>Spacja</Key> lub <Key>Enter</Key>. Serwer liczy
            punkty i pokazuje na planie Twoją pinezkę, prawdziwe miejsce i odległość w metrach.
          </GuideStep>
          <GuideStep n={5}>
            Po ostatniej rundzie widzisz podsumowanie: sumę punktów, pasek z wynikiem każdej rundy i ocenę od S do{' '}
            {LOWEST}.
          </GuideStep>
        </GuideSteps>
        <LegalP>
          Każda runda zaczyna się odliczaniem 3, 2, 1. Zegar rusza dopiero wtedy, gdy zdjęcie jest już na ekranie,
          więc wolniejszy internet nie zjada Ci czasu. Zwykła gra solo to {DEFAULT_SETTINGS.rounds} rund po{' '}
          {DEFAULT_SETTINGS.timePerRound === 60 ? 'minucie' : `${DEFAULT_SETTINGS.timePerRound} sekund`}.
        </LegalP>
        <LegalP>
          Bez konta zagrasz od razu w{' '}
          <Link href="/guest-game" className={GUIDE_LINK}>
            grę dla gości
          </Link>
          : też {ROUNDS_PER_GAME} rund i te same zasady liczenia punktów. Konto dokłada do tego XP, monety i punkty
          karnetu sezonu, a do tego gry online, Puzzle dnia i ranking.
        </LegalP>
      </>
    ),
  },
  {
    id: 'punkty',
    title: 'Jak liczone są punkty',
    content: (
      <>
        <LegalP>
          Za jedną rundę dostajesz od 0 do {MAX_ROUND_SCORE} punktów, więc gra z {ROUNDS_PER_GAME} rund daje
          najwyżej {FULL_GAME}. Punkty liczy serwer, nie Twoja przeglądarka, a prawdziwe miejsce zdjęcia trafia do
          Ciebie dopiero po strzale.
        </LegalP>
        <LegalList>
          <LegalItem>
            <LegalTerm>Najpierw piętro.</LegalTerm> Złe piętro to zawsze 0 punktów, nawet jeśli pinezka stoi idealnie
            nad właściwym miejscem, tylko piętro niżej. Kilka panoram ma więcej niż jedno dobre piętro i wtedy liczy
            się każde z nich.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Potem odległość.</LegalTerm> Wokół prawdziwego miejsca jest strefa idealnego trafienia:{' '}
            {PERFECT_RADIUS_PX} pikseli planu, czyli około {plNumber(PERFECT_M)} metra. Wszystko w tej strefie daje
            pełne {MAX_ROUND_SCORE}.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Każdy metr dalej kosztuje.</LegalTerm> Plan ma {MAP_PIXELS_PER_METER} pikseli na metr, a poza
            strefą każdy piksel odejmuje punkt. Metr pomyłki to więc {plNumber(POINTS_PER_METER)} punktów mniej.
          </LegalItem>
        </LegalList>
        <GuideTable caption="Ile punktów za pomyłkę (na dobrym piętrze)" head={['Odległość od celu', 'Punkty']} rows={SCORE_ROWS} />
        <GuideH3>Ocena w podsumowaniu</GuideH3>
        <LegalP>
          Ocena zależy od średniego wyniku na rundę, więc gry z 3 i z 10 rund ocenia się tak samo:
        </LegalP>
        <LegalList>
          {GRADES.map((g) => (
            <LegalItem key={g.grade}>
              <LegalTerm>
                {g.grade}, „{g.label}”:
              </LegalTerm>{' '}
              co najmniej {g.share}% maksimum, średnio {g.perRound} punktów na rundę.
            </LegalItem>
          ))}
          <LegalItem>
            <LegalTerm>
              {LOWEST}, „{LOWEST_LABEL}”:
            </LegalTerm>{' '}
            mniej niż połowa.
          </LegalItem>
        </LegalList>
        <LegalP>
          Z kontem za każde {POINTS_PER_COIN} punktów dostajesz monetę i {XP_PER_COIN === 1 ? 'tyle samo XP' : 'XP'}.
          Pełna gra za {FULL_GAME} punktów to {coinsFromScore(FULL_GAME)} monet, zanim doliczą się premie z
          modyfikatorów.
        </LegalP>
      </>
    ),
  },
  {
    id: 'ustawienia',
    title: 'Ustawienia gry solo',
    content: (
      <>
        <LegalP>
          Przed grą solo możesz zmienić liczbę rund ({SOLO_ROUND_OPTIONS.slice(0, -1).join(', ')} albo{' '}
          {SOLO_ROUND_OPTIONS[SOLO_ROUND_OPTIONS.length - 1]}) i czas na rundę: 15 sekund, 30 sekund, minutę, 2
          minuty albo bez limitu. Krótszy czas daje więcej diamentów: 15 sekund to +{GEMS_15}%, 30 sekund to +
          {GEMS_30}%.
        </LegalP>
        <GuideH3>Utrudnienia</GuideH3>
        <LegalList>
          {RESTRICTIONS.map((r) => (
            <LegalItem key={r.key}>
              <LegalTerm>{r.label}:</LegalTerm> {r.note}
              {r.gems > 0 ? `, +${r.gems}% diamentów.` : '.'}
            </LegalItem>
          ))}
        </LegalList>
        <GuideH3>Modyfikatory</GuideH3>
        <LegalP>
          Modyfikatory nic nie kosztują, a każdy dokłada procent do XP i monet. Możesz łączyć kilka naraz.
        </LegalP>
        <LegalList>
          {MODIFIER_LIST.map((m) => (
            <LegalItem key={m.key}>
              <LegalTerm>
                {m.label} (+{pct(m.xpBoost)}%):
              </LegalTerm>{' '}
              {MODIFIER_NOTES[m.key]}.
            </LegalItem>
          ))}
        </LegalList>
      </>
    ),
  },
  {
    id: 'mapa',
    title: 'Plan szkoły i sterowanie mapą',
    content: (
      <>
        <LegalP>
          Mapa to narysowany plan głównego budynku, piętro po piętrze: sale, ściany, drzwi, schody i podpisy. Każde
          piętro ma tę samą skalę, {MAP_PIXELS_PER_METER} pikseli planu na metr, a odległość po rundzie zawsze
          podajemy w metrach.
        </LegalP>
        <LegalList>
          <LegalItem>
            Piętra przełączasz zakładkami od {FIRST_FLOOR} do {LAST_FLOOR} albo klawiszami <Key>1</Key> do{' '}
            <Key>{FLOORS_MAIN.length}</Key>.
          </LegalItem>
          <LegalItem>
            Przeciągnięcie przesuwa plan. Kółko myszy i dwa palce przybliżają, podwójne stuknięcie też przybliża.
          </LegalItem>
          <LegalItem>
            Klawisze <Key>+</Key> i <Key>-</Key> przybliżają i oddalają plan, a <Key>0</Key> pokazuje cały budynek.
          </LegalItem>
          <LegalItem>
            Na telefonie mapa wysuwa się na całą wysokość ekranu, a przyciski są na tyle duże, żeby łatwo trafić w
            nie kciukiem.
          </LegalItem>
          <LegalItem>
            Zamknięcie mapy nie kasuje pinezki. Po ponownym otwarciu stoi tam, gdzie była, na tym samym piętrze.
          </LegalItem>
        </LegalList>
      </>
    ),
  },
  {
    id: 'klawisze',
    title: 'Skróty klawiszowe',
    content: (
      <>
        <LegalP>
          W trakcie rundy klawisz <Key>?</Key> pokazuje tę samą listę. Skróty z <Key>Ctrl</Key>, <Key>Alt</Key> i{' '}
          <Key>Cmd</Key> nie należą do gry, więc polskie litery pisane z <Key>AltGr</Key> działają normalnie.
        </LegalP>
        <GameHotkeysTable />
        <LegalP>
          Litery <Key>M</Key>, <Key>N</Key>, <Key>R</Key> i <Key>W</Key>
          <Key>A</Key>
          <Key>S</Key>
          <Key>D</Key> działają według układu klawiatury. <Key>Q</Key> i <Key>E</Key> działają według miejsca
          klawisza, więc zostają pod lewą ręką na każdym układzie. Więcej o klawiaturze i czytnikach ekranu jest w{' '}
          <Link href="/dostepnosc" className={GUIDE_LINK}>
            deklaracji dostępności
          </Link>
          .
        </LegalP>
      </>
    ),
  },
  {
    id: 'czas',
    title: 'Kiedy kończy się czas',
    content: (
      <>
        <LegalP>
          W ostatnich sekundach rundy ekran daje znać, że czas ucieka: brzegi robią się czerwone i zaciskają się
          coraz mocniej, obraz lekko drży, a przez ostatnie {HEARTBEAT_S} sekundy czerwień pulsuje jak bicie serca.
          Czytnik ekranu raz to ogłasza.
        </LegalP>
        <LegalP>
          Efekt zaczyna się {LOW_TIME_MAX_S} sekund przed końcem, a w krótkiej rundzie dopiero w jej ostatniej
          jednej trzeciej. W rundzie na 15 sekund czerwień trwa więc 5 sekund, a nie {LOW_TIME_MAX_S}.
        </LegalP>
        <LegalList>
          <LegalItem>
            Efekt wyłączysz w Ustawieniach gry: przełącznik „Efekt kończącego się czasu”. Ten sam przełącznik jest w{' '}
            <Link href="/dostepnosc#przelaczniki" className={GUIDE_LINK}>
              deklaracji dostępności
            </Link>
            .
          </LegalItem>
          <LegalItem>
            Z włączonym „Mniej ruchu” (albo ograniczeniem ruchu w systemie) nic nie drży i nie pulsuje. Zostaje tylko
            spokojna czerwona krawędź.
          </LegalItem>
          <LegalItem>
            Gdy zegar dojdzie do zera, runda kończy się wynikiem 0 i napisem „Za późno!”. Serwer daje kilka sekund
            zapasu na wolne łącze, ale nie da się przedłużyć rundy z przeglądarki.
          </LegalItem>
        </LegalList>
      </>
    ),
  },
  {
    id: 'porady',
    title: 'Porady',
    content: (
      <LegalList>
        <LegalItem>
          <LegalTerm>Najpierw piętro, potem miejsce.</LegalTerm> Złe piętro to twarde zero. Zanim zaczniesz celować w
          salę, upewnij się, że patrzysz na dobry poziom.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Obróć się dookoła.</LegalTerm> Nie strzelaj z pierwszego widoku. Numery sal, gabloty i tablice
          zdradzają więcej niż sam korytarz.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Przeklikaj piętra przed strzałem.</LegalTerm> Korytarze na różnych piętrach potrafią wyglądać
          bliźniaczo. Porównaj układ drzwi i schodów na planie z tym, co widzisz.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Strzał na czuja bije brak strzału.</LegalTerm> Gdy czas się kończy, postaw pinezkę gdziekolwiek
          na najbardziej prawdopodobnym piętrze. Brak pinezki to zawsze 0.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Celuj w środek strefy.</LegalTerm> Pełne {MAX_ROUND_SCORE} masz w promieniu {PERFECT_RADIUS_PX}{' '}
          pikseli, czyli trochę ponad metr. Z Precyzją to tylko {PERFECT_RADIUS_TIGHT_PX} pikseli, więc przybliż plan
          przed strzałem.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Ucz się szkoły w Eksploruj.</LegalTerm> Bez zegara chodzisz po strzałkach na podłodze, a każda ma
          podpis, dokąd prowadzi. To najlepszy trening przed grą na punkty. Wpisz salę w „Jak dojść do…”, a plan
          poprowadzi Cię wyznaczoną trasą, ze schodami włącznie.{' '}
          <Link href="/lern-map" className={GUIDE_LINK}>
            Otwórz Eksploruj
          </Link>
          .
        </LegalItem>
        <LegalItem>
          <LegalTerm>Krótsza runda to więcej diamentów.</LegalTerm> 15 sekund daje +{GEMS_15}%, 30 sekund +{GEMS_30}%.
          Hardcore, czyli bez ruchu i bez zoomu, dokłada kolejne +{HARDCORE}%.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Modyfikatory są za darmo.</LegalTerm> {MODIFIERS.inverted.label} dokłada{' '}
          {pct(MODIFIERS.inverted.xpBoost)}% XP i monet, {MODIFIERS.fog_of_war.label}{' '}
          {pct(MODIFIERS.fog_of_war.xpBoost)}%. Jeśli znasz szkołę, warto je włączać.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Boosty odpalaj, gdy siadasz do grania.</LegalTerm> XP Boost i Coins Boost działają po{' '}
          {BOOST_MINUTES} minut, więc nie włączaj ich na zapas.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Nie przerywaj serii.</LegalTerm> Codzienna skrzynka rośnie z serią dni: +
          {DAILY_STREAK_BONUS_PER_DAY}% za każdy dzień, do +{DAILY_STREAK_BONUS_CAP_PCT}%, a co {DAILY_GEM_MILESTONE}.
          dzień dosypuje {DAILY_MILESTONE_GEMS} diamentów.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Zaglądaj na Karnet.</LegalTerm> Czekają tam zadania dzienne i tygodniowe, które odświeżają się
          same i płacą XP i monetami, a trudniejsze także diamentami.
        </LegalItem>
        <LegalItem>
          <LegalTerm>Zapisz się do klasy.</LegalTerm> Twoje gry dorzucają klasie punkty, a klasowy karnet
          odblokowujecie razem.
        </LegalItem>
      </LegalList>
    ),
  },
  {
    id: 'bledy',
    title: 'Najczęstsze błędy',
    content: (
      <>
        <LegalList>
          <LegalItem>
            <LegalTerm>Dobre miejsce, złe piętro.</LegalTerm> Najdroższa pomyłka w grze: 0 punktów zamiast{' '}
            {MAX_ROUND_SCORE}. Łatwo o nią, gdy przeglądasz kilka pięter i stawiasz pinezkę na tym, które akurat
            zostało otwarte. Przed strzałem spójrz na zakładkę piętra.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Pinezka przy złej ścianie.</LegalTerm> Sąsiednia sala to często kilka metrów, a każdy metr to{' '}
            {plNumber(POINTS_PER_METER)} punktów. Przybliż plan i postaw pinezkę dokładnie po tej stronie ściany,
            którą widać na zdjęciu.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Strzał bez rozglądania się.</LegalTerm> Pierwszy kadr bywa pustą ścianą. Pół obrotu często
            pokazuje drzwi z numerem.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Czekanie do ostatniej sekundy.</LegalTerm> Runda zakończona przez zegar to „Za późno!” i 0.
            Zostaw sobie chwilę, szczególnie na słabym internecie.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Lustro bez pamiętania o lustrze.</LegalTerm> Z modyfikatorem {MODIFIERS.mirror.label} to, co
            widzisz po lewej, na planie jest po prawej.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Mylenie stron budynku.</LegalTerm> Patrz, gdzie są okna i schody na zdjęciu, i porównaj to z
            planem, zanim postawisz pinezkę.
          </LegalItem>
        </LegalList>
        <LegalP>
          Coś nie działa albo panorama pokazuje złe miejsce? Napisz przez{' '}
          <Link href="/contact" className={GUIDE_LINK}>
            formularz kontaktowy
          </Link>{' '}
          albo na <ExternalLink href="/discord">Discordzie</ExternalLink>.
        </LegalP>
      </>
    ),
  },
]

export default function JakGracPage() {
  return (
    <LegalShell
      title="Jak grać"
      intro="GórkaGuesser to zgadywanie, gdzie w Szkole Górki zrobiono zdjęcie. Tu masz wszystko po kolei: jak wygląda runda, skąd się biorą punkty, jak obsłużyć plan szkoły i klawiaturę, a na koniec porady i błędy, które kosztują najwięcej."
      sections={SECTIONS}
      warning={
        <LegalWarning>
          Znasz już zasady. Zobacz{' '}
          <Link href="/tryby" className={WARNING_LINK}>
            tryby gry
          </Link>{' '}
          albo{' '}
          <Link href="/home" className={WARNING_LINK}>
            zagraj teraz
          </Link>
          .
        </LegalWarning>
      }
      footerLinks={guideFooterLinks('/jak-grac')}
    />
  )
}
