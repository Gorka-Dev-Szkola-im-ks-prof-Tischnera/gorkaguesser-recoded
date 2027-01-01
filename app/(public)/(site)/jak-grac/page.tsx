import Link from 'next/link'
import AdSlot from '@/components/ads/AdSlot'
import { BtnLink } from '@/components/redesign/ui'
import { bonus, plNumber } from '@/components/site/format'
import { GameKeys } from '@/components/site/GameKeys'
import { sitePageMetadata } from '@/components/site/metadata'
import { DISCORD } from '@/components/site/pages'
import { Away, Fold, Paper, TapeTitle } from '@/components/site/parts'
import { ReadPage } from '@/components/site/ReadPage'
import { GRADE_THRESHOLDS, gameGrade } from '@/features/game/grade'
import { ROUNDS } from '@/features/game/settings/soloSettings'
import { COINS_PER_SCORE_POINT, MAP_PIXELS_PER_METER, MAX_ROUND_SCORE, MAX_SCORE_DISTANCE_PX, ROUNDS_PER_GAME, floorLabel } from '@/lib/constants'
import { DAILY_GEM_MILESTONE, DAILY_MILESTONE_GEMS, DAILY_STREAK_BONUS_CAP_PCT, DAILY_STREAK_BONUS_PER_DAY } from '@/lib/dailyChest'
import { DEFAULT_SETTINGS, MODIFIERS, calcGemsBoostFromRestriction, calcGemsBoostFromTime, type ModifierKey } from '@/lib/gameSettings'
import { HALL_PLAYABLE, mappedFloors } from '@/lib/mapCoverage'
import { PERFECT_RADIUS_PX, PERFECT_RADIUS_TIGHT_PX, calculateRoundScore, coinsFromScore } from '@/lib/scoreUtils'
import { PinDemo } from './PinDemo'

/*
 * Every number is read from the module the game scores with, so a change of balance changes the guide. The few that live only in a client
 * component or in the seed of the shop are written down here with the file they come from.
 */

export const metadata = sitePageMetadata({
  title: 'Jak grać',
  description:
    'Poradnik GórkaGuessera: jak wygląda runda, jak liczone są punkty, ustawienia gry solo, plan szkoły, skróty klawiszowe, porady i najczęstsze błędy.',
  path: '/jak-grac',
})

/** prisma/shopSeed.ts: how long an XP or a coin boost runs */
const BOOST_MINUTES = 20
/** features/game/screen/lowTime.ts, a client module: from here to the end, or the last third of a short round; the heartbeat at the very end */
const LOW_TIME_S = 10
const PULSE_S = 5

const FLOORS = mappedFloors('WF-1')
const TOP_FLOOR = floorLabel('WF-1', FLOORS[FLOORS.length - 1])
const PERFECT_M = plNumber(PERFECT_RADIUS_PX / MAP_PIXELS_PER_METER)
const PER_METRE = (MAX_ROUND_SCORE / MAX_SCORE_DISTANCE_PX) * MAP_PIXELS_PER_METER
const ZERO_AT = Math.floor((MAX_SCORE_DISTANCE_PX + PERFECT_RADIUS_PX) / MAP_PIXELS_PER_METER)
const FULL_GAME = ROUNDS_PER_GAME * MAX_ROUND_SCORE

const AT = { building: 'WF-1', floor: 1, x: 0, y: 0 } as const
const scoreAt = (metres: number) => calculateRoundScore(AT, { ...AT, x: metres * MAP_PIXELS_PER_METER }).score
const BARS = [1, 2, 5, 10, 15, ZERO_AT].map((m) => {
  const score = scoreAt(m)
  return { m, score, colour: score >= 450 ? '#8fd41f' : score >= 250 ? '#ffd02e' : score >= 100 ? '#ff9a4d' : '#ff3d9a' }
})

const GRADES = GRADE_THRESHOLDS.map((t) => ({ grade: t.grade, from: t.min ? `od ${Math.round(t.min * 100)}%` : 'poniżej', text: gameGrade(t.min * MAX_ROUND_SCORE, 1).label }))

const RESTRICTIONS = [
  { key: 'none', name: 'Standard', text: 'bez ograniczeń' },
  { key: 'no_zoom', name: 'Bez zoomu', text: 'nie przybliżysz zdjęcia' },
  { key: 'no_move', name: 'Nie ruszaj się', text: 'nie obrócisz kamery' },
  { key: 'no_move_no_zoom', name: 'Hardcore', text: 'ani ruchu, ani zoomu' },
].map((r) => ({ ...r, gems: calcGemsBoostFromRestriction(r.key) }))

const MODIFIER_TEXT: Record<ModifierKey, string> = {
  pixelated: 'obraz podzielony na duże piksele',
  grayscale: 'zdjęcie bez kolorów',
  cropped_view: 'widać tylko wycinek zdjęcia',
  zoomed_in: 'mocno przybliżony widok',
  fog_of_war: 'widać tylko środek',
  mirror: 'zdjęcie odbite w poziomie, lewa strona jest prawą',
  tighter_guess: `pełne ${MAX_ROUND_SCORE} masz tylko do ${plNumber(PERFECT_RADIUS_TIGHT_PX / MAP_PIXELS_PER_METER)} metra od celu`,
  inverted: 'odwrócone kolory',
}
const MODIFIER_LIST = (Object.keys(MODIFIERS) as ModifierKey[]).map((key) => ({ key, ...MODIFIERS[key] })).sort((a, b) => a.xpBoost - b.xpBoost)

const TIPS = [
  { name: 'Obróć się dookoła', text: 'Pierwszy kadr bywa pustą ścianą. Pół obrotu często pokazuje drzwi z numerem.' },
  { name: 'Przeklikaj piętra', text: 'Korytarze na różnych piętrach wyglądają bliźniaczo. Porównaj układ drzwi i schodów.' },
  { name: 'Strzał na czuja bije brak strzału', text: 'Kończy się czas? Postaw pinezkę gdziekolwiek na najbardziej prawdopodobnym piętrze.' },
  { name: 'Przybliż plan', text: `Pełne ${MAX_ROUND_SCORE} masz w promieniu niewiele ponad metra. Bez zbliżenia trudno w to trafić palcem.` },
  { name: 'Trenuj w Eksploruj', text: 'Chodzisz po szkole bez zegara, a plan pokazuje, gdzie stoisz. Wpisz salę, a poprowadzi Cię do niej, ze schodami włącznie.' },
  { name: 'Nie przerywaj serii', text: `Skrzynka dnia rośnie o ${DAILY_STREAK_BONUS_PER_DAY}% za każdy dzień z rzędu, najwyżej do ${DAILY_STREAK_BONUS_CAP_PCT}%, a co ${DAILY_GEM_MILESTONE}. dzień dosypuje ${DAILY_MILESTONE_GEMS} gemów.` },
  { name: 'Modyfikatory są za darmo', text: `${MODIFIERS.inverted.label} dokłada ${bonus(MODIFIERS.inverted.xpBoost)} XP i monet, ${MODIFIERS.fog_of_war.label} ${bonus(MODIFIERS.fog_of_war.xpBoost)}. Znasz szkołę? Włączaj.` },
  { name: 'Boost odpal, gdy siadasz do gry', text: `Działa ${BOOST_MINUTES} minut od kliknięcia, więc nie włączaj go na zapas.` },
  { name: 'Zaglądaj na zadania', text: 'Dzienne i tygodniowe odświeżają się same i płacą XP i monetami, a trudniejsze także gemami. Masz klasę? Twoje gry dokładają punkty i jej.' },
]

const MISTAKES = [
  { cost: `${MAX_ROUND_SCORE} pkt`, name: 'Dobre miejsce, złe piętro', text: 'Łatwo o to, gdy przeglądasz kilka pięter i stawiasz pinezkę na tym, które akurat zostało otwarte. Przed strzałem spójrz na zakładkę.' },
  { cost: `${plNumber(PER_METRE)} / metr`, name: 'Pinezka po złej stronie ściany', text: 'Sąsiednia sala to często kilka metrów. Postaw pinezkę po tej stronie, którą widać na zdjęciu.' },
  { cost: 'cała runda', name: 'Czekanie do ostatniej sekundy', text: 'Gdy zegar dojdzie do zera, a na planie nie ma pinezki, runda kończy się wynikiem 0. Postaw ją wcześniej i popraw, jeśli zdążysz.' },
  { cost: 'strona', name: 'Zapomniane lustro', text: `Z modyfikatorem ${MODIFIERS.mirror.label} to, co widzisz po lewej, na planie jest po prawej.` },
  { cost: 'kierunek', name: 'Pomylone skrzydło', text: 'Patrz, gdzie na zdjęciu są okna i schody, i porównaj to z planem, zanim postawisz pinezkę.' },
]

const MARKS = [
  { id: 'runda', name: 'Runda krok po kroku' },
  { id: 'punkty', name: 'Skąd się biorą punkty' },
  { id: 'ocena', name: 'Ocena na koniec' },
  { id: 'ustawienia', name: 'Ustawienia gry solo' },
  { id: 'mapa', name: 'Plan i klawisze' },
  { id: 'czas', name: 'Kiedy kończy się czas' },
  { id: 'porady', name: 'Zanim strzelisz' },
  { id: 'bledy', name: 'Co kosztuje najwięcej' },
]

export default function HowToPlayPage() {
  return (
    <ReadPage page="how" contents={{ name: 'Na tej stronie', marks: MARKS }} more={<div className="gcta"><BtnLink href="/home">Zagraj</BtnLink></div>}>
      <PinDemo />

      <Paper id="runda">
        <h2>Runda krok po kroku</h2>
        <ol className="gmis wp12-steps">
          <li><em aria-hidden>1</em><p>Dostajesz zdjęcie 360° z jakiegoś miejsca w szkole. Przeciągnij, żeby się rozejrzeć, i przybliż to, co ciekawe: numer sali, plakat, gablotę, kaloryfer.</p></li>
          <li><em aria-hidden>2</em><p>Otwierasz mapę przyciskiem <b>Mapa</b> albo klawiszem <span className="wp12-nb"><kbd>M</kbd>.</span> To plan szkoły, piętra od {floorLabel('WF-1', FLOORS[0])} do {TOP_FLOOR}{HALL_PLAYABLE && <>, a w zakładce <b>WF</b> dwa piętra sali gimnastycznej</>}.</p></li>
          <li><em aria-hidden>3</em><p>Wybierasz {HALL_PLAYABLE && 'budynek i '}piętro i stukasz w plan tam, gdzie Twoim zdaniem stał aparat. Pinezkę możesz przesuwać, dopóki nie zgadniesz.</p></li>
          <li><em aria-hidden>4</em><p>Klikasz <b>Zgadnij</b> albo wciskasz <span className="wp12-nb"><kbd>Spacja</kbd>.</span> Na planie pojawia się prawdziwe miejsce, Twoja pinezka i odległość w metrach.</p></li>
          <li><em aria-hidden>5</em><p>Po ostatniej rundzie widzisz sumę, wynik każdej rundy i ocenę od {GRADES[0].grade} do {GRADES[GRADES.length - 1].grade}.</p></li>
        </ol>
        <p>Zwykła gra solo to {DEFAULT_SETTINGS.rounds} rund po {DEFAULT_SETTINGS.timePerRound === 60 ? 'minucie' : `${DEFAULT_SETTINGS.timePerRound} sekund`}. Zegar rusza dopiero wtedy, gdy zdjęcie jest na ekranie, więc wolny internet nie zjada Ci czasu. <Link href="/guest-game">Jako gość</Link> grasz bez zegara, a punkty liczymy tak samo.</p>
      </Paper>

      <Paper id="punkty">
        <h2>Skąd się biorą punkty</h2>
        <ul>
          <li><b>Najpierw piętro.</b> Złe piętro to zawsze 0, nawet jeśli pinezka stoi idealnie nad właściwym miejscem. Kilka zdjęć ma więcej niż jedno dobre piętro, wtedy liczy się każde z nich.</li>
          <li><b>Potem odległość.</b> Do {PERFECT_M} metra od celu dostajesz pełne {MAX_ROUND_SCORE}.</li>
          <li><b>Każdy metr dalej</b> kosztuje {plNumber(PER_METRE)} punktów. Około {ZERO_AT} metrów od celu punkty się kończą.</li>
        </ul>
        <h3>Na dobrym piętrze</h3>
        <div className="gba" role="table" aria-label="Ile punktów za pomyłkę na dobrym piętrze">
          {BARS.map((b) => (
            <div key={b.m} role="row"><span role="rowheader">{b.m} m</span><u aria-hidden style={{ background: b.colour, width: `${Math.max(2, (b.score / MAX_ROUND_SCORE) * 100)}%` }} /><b role="cell">{b.score}</b></div>
          ))}
        </div>
        <p>Z kontem za każde {Math.round(1 / COINS_PER_SCORE_POINT)} punktów wpada jedna moneta, jeden punkt doświadczenia i jeden punkt karnetu. Pełna gra za {plNumber(FULL_GAME)} punktów to {coinsFromScore(FULL_GAME)} monet, zanim doliczymy premie.</p>
      </Paper>

      <TapeTitle id="ocena">Ocena na koniec</TapeTitle>
      <div className="ggr">
        {GRADES.map((g) => (
          <div key={g.grade}><span className={`gradew g-${g.grade}`} aria-hidden><i /><b>{g.grade}</b></span><span className="sr-only">{g.grade}: </span><strong>{g.from}</strong><small>{g.text}</small></div>
        ))}
      </div>

      <AdSlot placement="landing" hasContent />

      <Paper id="ustawienia">
        <h2>Ustawienia gry solo</h2>
        <p>Pokazują się po kliknięciu GRAJ. Wybierasz liczbę rund ({ROUNDS.slice(0, -1).join(', ')} albo {ROUNDS.at(-1)}) i czas: 15 albo 30 sekund, minutę, 2 minuty albo bez limitu. Krótszy czas płaci więcej gemów: 15 sekund {bonus(calcGemsBoostFromTime(15))}, 30 sekund {bonus(calcGemsBoostFromTime(30))}.</p>
        <p>Zaznacz „Zapamiętaj mój wybór”, a GRAJ będzie od razu zaczynać grę z tymi ustawieniami. Potem zmienisz je paskiem z zębatką pod napisem SOLO.</p>
        <div className="gcats">
          <Fold name="Utrudnienia, za gemy">
            <ul>{RESTRICTIONS.map((r) => <li key={r.key}><b>{r.name}:</b> {r.text}{r.gems > 0 && `, ${bonus(r.gems)} gemów`}.</li>)}</ul>
          </Fold>
          <Fold name="Modyfikatory, za XP i monety">
            <p>Nic nie kosztują i można łączyć kilka naraz.</p>
            <ul>{MODIFIER_LIST.map((m) => <li key={m.key}><b>{m.label} ({bonus(m.xpBoost)}):</b> {MODIFIER_TEXT[m.key]}.</li>)}</ul>
          </Fold>
        </div>
      </Paper>

      <Paper id="mapa">
        <h2>Plan i klawisze</h2>
        <ul>
          <li>Przeciągnięcie przesuwa plan. Przybliżasz kółkiem myszy, dwoma palcami albo podwójnym stuknięciem.</li>
          <li>Zamknięcie mapy nie kasuje pinezki. Po otwarciu stoi tam, gdzie była.</li>
          <li>Na telefonie mapa wyjeżdża od dołu, a zdjęcie i zegar zostają nad nią.</li>
          <li>Każde piętro ma tę samą skalę, więc metr na planie to zawsze metr.</li>
        </ul>
        <div id="klawisze"><GameKeys /></div>
        <p>Skróty z <kbd>Ctrl</kbd>, <kbd>Alt</kbd> i <kbd>Cmd</kbd> nie należą do gry, więc polskie litery piszesz normalnie. <kbd>Q</kbd> i <kbd>E</kbd> działają według miejsca na klawiaturze, reszta liter według układu. Więcej o klawiaturze i czytnikach ekranu jest na stronie <Link href="/dostepnosc#klawiatura">Dostępność</Link>.</p>
      </Paper>

      <Paper id="czas">
        <h2>Kiedy kończy się czas</h2>
        <p>Na {LOW_TIME_S} sekund przed końcem brzegi ekranu pulsują na czerwono, a zegar tyka. Przez ostatnie {PULSE_S} sekund słychać do tego bicie serca. W krótkiej rundzie czerwień zaczyna się dopiero w jej ostatniej jednej trzeciej. Czytnik ekranu mówi o tym raz.</p>
        <ul>
          <li>Efekt wyłączysz w Ustawieniach albo na stronie <Link href="/dostepnosc#przelaczniki">Dostępność</Link>.</li>
          <li>Z włączonym „Mniej ruchu” nic nie pulsuje, zostaje spokojna czerwona krawędź.</li>
          <li>W solo pinezka, która stoi na planie, gdy skończy się czas, liczy się jak zgadnięcie. W Versus musisz zdążyć kliknąć „Zgadnij”.</li>
          <li>Serwer daje kilka sekund zapasu na wolne łącze, ale rundy nie da się przedłużyć z przeglądarki.</li>
        </ul>
      </Paper>

      <TapeTitle id="porady">Zanim strzelisz</TapeTitle>
      <div className="gno">
        {TIPS.map((t) => <div key={t.name}><b>{t.name}</b><p>{t.text}</p></div>)}
      </div>

      <Paper id="bledy">
        <h2>Co kosztuje najwięcej</h2>
        <div className="gmis">
          {MISTAKES.map((m) => <div key={m.name}><em>{m.cost}</em><p><b className="t">{m.name}</b>{m.text}</p></div>)}
        </div>
        <p>Zdjęcie pokazuje złe miejsce albo coś nie działa? <Link href="/contact?kategoria=blad">Napisz do nas</Link> albo wpadnij na <Away href={DISCORD}>Discorda</Away>.</p>
        <div className="gcta"><BtnLink href="/guest-game">Zagraj bez konta</BtnLink><Link className="lnk" href="/tryby">Zobacz tryby</Link></div>
      </Paper>
    </ReadPage>
  )
}
