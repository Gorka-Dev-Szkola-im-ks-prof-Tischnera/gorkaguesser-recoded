import Link from 'next/link'
import type { ReactNode } from 'react'
import AdSlot from '@/components/ads/AdSlot'
import { BtnLink } from '@/components/redesign/ui'
import { bonus, plNumber } from '@/components/site/format'
import { sitePageMetadata } from '@/components/site/metadata'
import { Fold, Paper, TapeTitle } from '@/components/site/parts'
import { ReadPage } from '@/components/site/ReadPage'
import { HP_STOPS, STRESS_STOPS, TIME_STOPS, roundStops, seatStops } from '@/features/versus/lobby/roomForm'
import { MAP_PIXELS_PER_METER, MAX_ROUND_SCORE, ROUNDS_PER_GAME } from '@/lib/constants'
import { DEFAULT_SETTINGS, MODIFIERS, calcGemsBoostFromTime } from '@/lib/gameSettings'
import { plural } from '@/lib/mapCoverage'
import { PUZZLE_ASSEMBLED_BONUS, PUZZLE_GEMS_ON_PERFECT, PUZZLE_MAX_GUESSES, PUZZLE_PERFECT_THRESHOLD, PUZZLE_SOLVE_THRESHOLD, PUZZLE_TILES } from '@/lib/puzzle'
import { CHALLENGE_TTL_MS, INVITE_TTL_MS, SEND_LIMITS } from '@/lib/socket/realtimeContract'
import { CHAT_REACTION_KEYS } from '@/lib/versusChat'
import { COOP_LEVELS, COOP_LEVEL_ORDER, MODE_ORDER, MODE_RULES, QUICK_MATCH_MODES, blitzFactor, duelMultiplier, formatMultiplier } from '@/lib/versusModes'
import { COMEBACK_ROUNDS, GREAT_ROUND_SCORE, NARROW_RADIUS_PX, POWER_UPS, POWER_UP_ORDER, STREAK_ROUNDS, STREAK_SCORE } from '@/lib/versusPowerUps'
import { DEFAULT_START_HP, EXTRA_TIME_MS, LOBBY_COUNTDOWN_MS, POWER_UP_MAX_HELD, QUICK_MATCH_START_MS, hpThreshold, type Gamemode, type PowerUpKey } from '@/lib/versusTypes'

/*
 * The cards are drawn from the table the server runs the rooms with (lib/versusModes.ts), and the examples call the functions it scores
 * with, so a new mode or a changed bonus turns up here by itself.
 */

export const metadata = sitePageMetadata({
  title: 'Tryby gry',
  description:
    'Wszystkie tryby GórkaGuessera: solo, Puzzle dnia, Eksploruj i osiem trybów online, a do tego power-upy, szybki mecz, mecze z botami i pojedynki ze znajomymi.',
  path: '/tryby',
})

/** lib/socket/roomState.ts: three random bytes, written as six characters */
const CODE_LENGTH = 6
/** lib/socket/playerCleanup.ts (it brings the database client along): how long a lost seat waits in a match, and in an empty lobby */
const SEAT_WAITS_S = 45
const LOBBY_WAITS_MIN = 3
/** prisma/schema.prisma: the rating everybody starts with */
const ELO_START = 1000

const seconds = (ms: number) => Math.round(ms / 1000)
const last = <T,>(list: readonly T[]) => list[list.length - 1]
const people = (n: number) => `${n} ${plural(n, 'osoba', 'osoby', 'osób')}`
/** The first round for which something is true. */
const firstRound = (is: (round: number) => boolean) => Array.from({ length: 50 }, (_, k) => k + 1).find(is) ?? 0

/* ---------------------------------------------------------------- worked examples */

const HP_CHART = Array.from({ length: 9 }, (_, k) => hpThreshold(k + 1))
const HP_GROWS = Math.round((hpThreshold(2) / hpThreshold(1) - 1) * 100)
const HP_BLEEDS = firstRound((r) => hpThreshold(r) > MAX_ROUND_SCORE)
const HP_ZERO_OUT = firstRound((r) => Array.from({ length: r }, (_, k) => hpThreshold(k + 1)).reduce((a, b) => a + b) >= DEFAULT_START_HP)
const DUEL_GROWS = firstRound((r) => duelMultiplier(r) > 1)
const DUEL = { round: 5, mine: 300, theirs: 420 }
const BLITZ_SCORE = 400
const STRESS = [STRESS_STOPS.all[0], last(STRESS_STOPS.all)]
const TIME = TIME_STOPS.all.filter((s) => s > 0)
const CAP = roundStops('best_score', false).all.filter((n) => n > 0)

/* ---------------------------------------------------------------- the cards */

const LOOK: Record<Gamemode, { id: string; icon: string; colour: string; short: string }> = {
  standard: { id: 'tryb-klasyk', icon: 'ic-trophy', colour: '#ffd02e', short: 'Suma punktów' },
  health_loss: { id: 'tryb-hp', icon: 'ic-fire', colour: '#ff6b1a', short: 'Próg rośnie co rundę' },
  best_score: { id: 'tryb-najlepszy', icon: 'ic-star', colour: '#ffb21a', short: 'Po rundzie ktoś odpada' },
  duel: { id: 'tryb-pojedynek', icon: 'ic-fist', colour: '#ff3d9a', short: 'Jeden na jednego' },
  blitz: { id: 'tryb-blitz', icon: 'ic-bolt', colour: '#22c9e0', short: `${MODE_RULES.blitz.fixedTime} sekund, liczy się tempo` },
  class_teams: { id: 'tryb-klasa', icon: 'ic-peace', colour: '#8fd41f', short: 'Grasz za swoich' },
  coop: { id: 'tryb-weglarz', icon: 'i-robot', colour: '#c9b2f5', short: 'Drużyna kontra bot' },
  sudden_death: { id: 'tryb-nagla', icon: 'i-cross', colour: '#e7dcf7', short: 'Złe piętro i po Tobie' },
}

/** Who fits in, how a match looks when nobody changes anything, and what it pays extra. */
function facts(mode: Gamemode): { text: string; tone?: 'g' | 'k' }[] {
  const { minPlayers, maxPlayers, coop, teams, hp, fixedTime, roundsAreCap, defaults, quickMatch, botMatch, gemBonus, gemBonusWinnersOnly } = MODE_RULES[mode]
  const most = last(seatStops(mode).all)
  const rounds = roundsAreCap
    ? defaults.rounds ? `limit ${defaults.rounds} rund` : hp ? null : 'bez limitu rund'
    : `${defaults.rounds} rund po ${fixedTime ?? defaults.timePerRound} s`
  return [
    { text: minPlayers === maxPlayers ? `dokładnie ${people(maxPlayers)}` : `${coop ? minPlayers - 1 : minPlayers} do ${people(most)}` },
    ...(teams ? [{ text: 'co najmniej 2 klasy' }] : []),
    ...(hp ? [{ text: `start ${plNumber(defaults.startHp)} HP` }] : []),
    ...(rounds ? [{ text: rounds }] : []),
    ...(coop ? [{ text: `${COOP_LEVEL_ORDER.length} poziomy` }, { text: 'bez rankingu' }] : []),
    ...(quickMatch ? [{ text: 'szybki mecz', tone: 'k' as const }] : []),
    ...(botMatch ? [{ text: 'mecz z botem', tone: 'k' as const }] : []),
    ...(gemBonus ? [{ text: `+${gemBonus}% gemów${gemBonusWinnersOnly ? ' za wygraną' : ''}`, tone: 'g' as const }] : []),
  ]
}

const BODY: Record<Gamemode, ReactNode> = {
  standard: <p>Wszyscy grają każdą rundę, wygrywa najwyższa suma. Prosto i uczciwie. W tym trybie zagrasz też mecz rankingowy z botem.</p>,
  health_loss: (
    <>
      <p>Wynik poniżej progu zabiera Ci brakujące punkty z HP. Od {HP_BLEEDS}. rundy próg jest wyższy niż idealny strzał, więc krwawią wszyscy. Zostaje ostatnia osoba z HP.</p>
      <div className="ghpc" role="img" aria-label={`Próg punktów w rundach od 1 do ${HP_CHART.length}: ${HP_CHART.join(', ')}`}>
        {HP_CHART.map((p, k) => <span key={k} aria-hidden><b>{p}</b><i style={{ height: Math.round((p / last(HP_CHART)) * 68), background: p > MAX_ROUND_SCORE ? '#d10f6b' : undefined }} />{k + 1}</span>)}
      </div>
      <Fold name="Dokładniej" h="h4"><p>Próg rośnie o {HP_GROWS}% co rundę. Kto w ogóle nie trafia, przy {plNumber(DEFAULT_START_HP)} HP odpada w {HP_ZERO_OUT}. rundzie. Gdy skończy się limit rund, wygrywa ten, komu zostało najwięcej HP. Start można ustawić od {HP_STOPS.all[0]} do {plNumber(last(HP_STOPS.all))} HP.</p></Fold>
    </>
  ),
  best_score: (
    <>
      <p>Po każdej rundzie odpada najsłabszy wynik. Nie trzeba wygrywać rund, wystarczy nie być na samym dole.</p>
      <Fold name="A przy remisie?" h="h4"><p>Odpadają wszyscy z najniższym wynikiem. Jeśli taki sam mają wszyscy w grze, nie odpada nikt.</p></Fold>
    </>
  ),
  duel: (
    <>
      <p>Kto ma słabszą rundę, traci tyle HP, ile wynosi różnica. Od {DUEL_GROWS}. rundy różnica liczy się razy {formatMultiplier(duelMultiplier(DUEL_GROWS))}, a co dwie następne mnożnik rośnie o pół. Masz {DUEL.mine}, rywal {DUEL.theirs}, trwa {DUEL.round}. runda? Tracisz {Math.round((DUEL.theirs - DUEL.mine) * duelMultiplier(DUEL.round))}.</p>
      <p>To także tryb wyzwań między znajomymi i drugi tryb rankingowy z botem.</p>
    </>
  ),
  blitz: <p>Im szybciej strzelisz, tym więcej punktów zostaje: od razu wszystkie, w ostatniej chwili {blitzFactor(0, 1) === 0.5 ? 'połowa' : `razy ${plNumber(blitzFactor(0, 1))}`}. Za {BLITZ_SCORE} punktów w połowie czasu dostajesz {Math.round(BLITZ_SCORE * blitzFactor(1, 2))}. Czasu rundy nie da się tu zmienić.</p>,
  class_teams: (
    <>
      <p>W każdej rundzie klasa dostaje średnią swoich graczy, a nie sumę. Pięć osób nie wygrywa więc z dwiema samą liczebnością.</p>
      <Fold name="Skąd gra zna moją klasę?" h="h4"><p>Ze szkolnego konta albo z klasy, do której dołączysz w grze. Kto jej nie ma, wybiera ją w lobby. Brak strzału liczy się jako 0, a remis na szczycie nie daje zwycięzcy.</p></Fold>
    </>
  ),
  coop: (
    <>
      <p>Średnia całej ekipy staje do wyniku Węglarza, wygrywa większa suma. Poziom wybiera gospodarz:</p>
      <ul>{COOP_LEVEL_ORDER.map((level) => <li key={level}><b>„{COOP_LEVELS[level].label}”.</b> {COOP_LEVELS[level].hint}</li>)}</ul>
    </>
  ),
  sudden_death: <p>Złe piętro albo brak strzału i odpadasz, a dalej oglądasz jako widz. Jeśli pomylą się wszyscy naraz, nikt nie odpada. Przy limicie rund wygrywa ten, kto ma najwięcej punktów.</p>,
}

function Card({ id, colour, icon, name, short, facts: list, children }: { id?: string; colour: string; icon: string; name: string; short: string; facts: { text: string; tone?: string }[]; children: ReactNode }) {
  return (
    <div className="gwr" id={id}>
      <article>
        <div className="gmoh" style={{ background: colour }}><span aria-hidden className={`ic ${icon}`} /><div><h3>{name}</h3><small>{short}</small></div></div>
        <div className="gmob"><ul className="gch">{list.map((f) => <li key={f.text} className={f.tone}>{f.text}</li>)}</ul>{children}</div>
      </article>
    </div>
  )
}

/* ---------------------------------------------------------------- power-ups */

const POWER_UP: Record<PowerUpKey, { icon: string; name: string; text: string }> = {
  extra_time: { icon: 'k-stop', name: POWER_UPS.extra_time.label, text: `${seconds(EXTRA_TIME_MS)} sekund więcej w tej rundzie, tylko dla Ciebie. Nie w Blitzu i nie bez limitu czasu.` },
  floor_hint: { icon: 'k-lift', name: 'Piętro', text: 'Pokazuje, na którym piętrze jest cel.' },
  narrow: { icon: 'k-comp', name: POWER_UPS.narrow.label, text: `Koło na mapie, w którym na pewno jest cel. Ma ${plNumber(NARROW_RADIUS_PX / MAP_PIXELS_PER_METER)} metrów promienia, piętra nie zdradza.` },
  shield: { icon: 'k-crest', name: POWER_UPS.shield.label, text: `Następna utrata HP nic Ci nie zabierze. W trybach ${MODE_RULES.health_loss.label} i ${MODE_RULES.duel.label}.` },
  clear_view: { icon: 'k-spon', name: POWER_UPS.clear_view.label, text: 'Zdejmuje utrudnienia ze zdjęcia do końca rundy, jeśli pokój jakieś włączył.' },
}

const MARKS = [
  { id: 'w-pojedynke', name: 'W pojedynkę' },
  { id: 'tryby-online', name: 'Online, osiem trybów' },
  { id: 'power-upy', name: 'Power-upy' },
  { id: 'z-kim-grac', name: 'Z kim grać' },
  { id: 'online', name: 'Jak działa pokój' },
]

export default function ModesPage() {
  return (
    <ReadPage
      page="modes"
      contents={{ name: 'Na tej stronie', marks: MARKS }}
      more={<><p className="wp12-far">Dostałeś kod pokoju? Wpisz go na ekranie Graj, w trybie Versus. Po zalogowaniu trafisz prosto do pokoju.</p><div className="gcta"><BtnLink href="/home">Mam kod</BtnLink></div></>}
    >
      <Paper>
        <h2>Sam, z ekipą albo przeciwko Węglarzowi</h2>
        <p>Zasada jest zawsze ta sama: zdjęcie, piętro, pinezka. Tryb decyduje, co się dzieje z Twoim wynikiem. Online jest ich {MODE_ORDER.length}, a do tego solo, codzienna układanka i spacer bez punktów.</p>
      </Paper>

      <TapeTitle id="w-pojedynke">W pojedynkę</TapeTitle>
      <div className="gmo g3">
        <Card id="solo" colour="#ff3d9a" icon="ic-pin" name="Solo" short="Kilka panoram, plan i zegar" facts={[{ text: 'bez konta też', tone: 'g' }, { text: 'od 1 do 10 rund' }, { text: 'od 15 s do bez limitu' }]}>
          <p>Domyślnie {DEFAULT_SETTINGS.rounds} rund po minucie. Przed grą zmienisz liczbę rund, czas i dołożysz utrudnienia: 15 sekund na rundę daje {bonus(calcGemsBoostFromTime(15))} gemów, a {MODIFIERS.inverted.label} podbija monety i doświadczenie o {Math.round(MODIFIERS.inverted.xpBoost * 100)}%. Resztę opisuje <Link href="/jak-grac#ustawienia">poradnik</Link>.</p>
          <p>Bez konta zagrasz {ROUNDS_PER_GAME} rund bez zegara i bez nagród. Punkty liczymy tak samo.</p>
        </Card>
        <Card id="puzzle" colour="#22c9e0" icon="ic-puzzle" name="Puzzle dnia" short="Jedna układanka na dobę" facts={[{ text: 'z kontem' }, { text: `${PUZZLE_TILES} kawałków` }, { text: `${PUZZLE_MAX_GUESSES} próby` }]}>
          <p>Kadr z jednej panoramy pocięty na kawałki. Zgadywać możesz od pierwszej sekundy, ale ułożony obrazek dokłada {Math.round(PUZZLE_ASSEMBLED_BONUS * 100)}% do nagrody. Dzień jest zaliczony od {PUZZLE_SOLVE_THRESHOLD} punktów.</p>
          <Fold name="Dokładniej" h="h4"><p>Raz na podejście obrócisz kamerę i dostaniesz drugi kadr z tego samego miejsca. Nagroda maleje z każdą próbą, a {PUZZLE_PERFECT_THRESHOLD} i więcej za pierwszym razem dokłada {PUZZLE_GEMS_ON_PERFECT} gemy. Po wszystkim oglądasz całą panoramę i tabelę dnia, a skrzynkę dostajesz nawet za nieudane podejście. <Link href="/puzzle">Otwórz dzisiejszą</Link>.</p></Fold>
        </Card>
        <Card id="eksploruj" colour="#8fd41f" icon="ic-compass" name="Eksploruj" short="Spacer po szkole w 360" facts={[{ text: 'bez zegara' }, { text: 'bez punktów' }]}>
          <p>Chodzisz po strzałkach na podłodze, a każda mówi, dokąd prowadzi. Wpisz salę w „Jak dojść do…”, a plan poprowadzi Cię najkrótszą drogą, ze schodami włącznie.</p>
          <Fold name="Dokładniej" h="h4"><p>Na planie widać, gdzie stoisz i w którą stronę patrzysz. Stuknięcie w salę otwiera najlepsze zdjęcie, od razu zwrócone w jej stronę. Na telefonie mały plan siedzi w rogu i po stuknięciu rośnie. <Link href="/lern-map">Otwórz Eksploruj</Link>.</p></Fold>
        </Card>
      </div>

      <TapeTitle id="tryby-online">Online, osiem trybów</TapeTitle>
      <div className="gmo">
        {MODE_ORDER.map((mode) => <Card key={mode} {...LOOK[mode]} name={MODE_RULES[mode].label} facts={facts(mode)}>{BODY[mode]}</Card>)}
      </div>

      <AdSlot placement="landing" hasContent />

      <TapeTitle id="power-upy">Power-upy</TapeTitle>
      <div className="gpu">
        {POWER_UP_ORDER.map((key) => <div key={key}><span aria-hidden className={`ic ${POWER_UP[key].icon}`} /><b>{POWER_UP[key].name}</b><p>{POWER_UP[key].text}</p></div>)}
      </div>
      <Paper>
        <h2>Jak je zdobyć</h2>
        <p>Nie kupisz ich. Wpadają w trakcie meczu, najwyżej jeden na rundę, i znikają, gdy mecz się kończy:</p>
        <ul>
          <li>za {GREAT_ROUND_SCORE} albo więcej punktów w jednej rundzie,</li>
          <li>za {STREAK_ROUNDS} rundy z rzędu po co najmniej {STREAK_SCORE},</li>
          <li>na odrobienie strat, gdy {COMEBACK_ROUNDS} razy jesteś na ostatnim miejscu.</li>
        </ul>
        <p>Trzymasz najwyżej {POWER_UP_MAX_HELD} i używasz jednego na rundę. Na komputerze odpalasz je klawiszami <kbd>Q</kbd> i <kbd>E</kbd>, na telefonie stuknięciem. Rywale widzą tylko, że ktoś czegoś użył. Szybki mecz i mecze z botem są bez power-upów, we własnym pokoju wyłącza je gospodarz, a dla siebie wyłączysz je wszędzie w Ustawieniach. Pełne zasady są w <Link href="/regulamin#power-upy">regulaminie</Link>.</p>
      </Paper>

      <Paper id="z-kim-grac">
        <h2>Z kim grać</h2>
        <h3 id="szybki-mecz">Szybki mecz</h3>
        <p>{QUICK_MATCH_MODES.map((m) => MODE_RULES[m].label).join(' albo ')}, jeden na jednego. Dostajesz pierwszą osobę, która czeka na ten sam tryb, i po {seconds(QUICK_MATCH_START_MS)} sekundach gracie. Gdy nikogo nie ma, podsuwamy bota o podobnym ELO.</p>
        <h3>Własny pokój</h3>
        <p>Wybierasz tryb i ustawienia, a kod z {CODE_LENGTH} znaków albo link wysyłasz ekipie. Każdy wchodzi ze swojego konta. Pokój publiczny widać na liście, do prywatnego wejdzie tylko ten, kto zna kod. Kto nie jest gospodarzem, klika „Zaproponuj” i podsuwa swoje ustawienia.</p>
        <h3>Mecz z botem</h3>
        <p>{MODE_ORDER.filter((m) => MODE_RULES[m].botMatch).map((m) => MODE_RULES[m].label).join(' albo ')} na ELO, które każdy zaczyna od {plNumber(ELO_START)}. Boty mają stały ranking, więc zmienia się tylko Twój.</p>
        <h3 id="pojedynki">Wyzwanie i zaproszenie</h3>
        <p>Widzisz znajomego online? „Wyzwij” wysyła pojedynek, a druga strona ma {seconds(CHALLENGE_TTL_MS)} sekund, żeby go przyjąć. Zaproszenie do pokoju żyje {Math.round(INVITE_TTL_MS / 60_000)} minut, a kto jest offline, znajdzie je w powiadomieniach.</p>
        <div className="gcats">
          <Fold name="Limity i prywatność"><p>Wyzwań wyślesz najwyżej {SEND_LIMITS.challenge.perMinute} na minutę i {SEND_LIMITS.challenge.perHour} na godzinę, a zaproszeń {SEND_LIMITS.invite.perMinute} i {SEND_LIMITS.invite.perHour}. W Ustawieniach zdecydujesz, czy widać, że jesteś online, i kto może Cię zapraszać. Zablokowana osoba nie zobaczy Cię nigdzie, a Ty jej. Jedno konto gra naraz w jednym meczu.</p></Fold>
        </div>
        <div className="gcta"><BtnLink href="/home">Zagraj teraz</BtnLink><Link className="lnk" href="/jak-grac#punkty">Jak liczymy punkty</Link></div>
      </Paper>

      <Paper id="online">
        <h2>Jak działa pokój</h2>
        <ul>
          <li><b>Start.</b> Gdy dwie osoby są gotowe, rusza {seconds(LOBBY_COUNTDOWN_MS)} sekund odliczania. Gdy gotowi są wszyscy, gra startuje od razu.</li>
          <li><b>Rozłączenie.</b> Miejsce czeka na Ciebie {SEAT_WAITS_S} sekund, więc odświeżenie strony nie wyrzuca z meczu. W pustym lobby czeka {LOBBY_WAITS_MIN} minuty, żebyś zdążył wysłać komuś kod.</li>
          <li><b>Ustawienia.</b> Od {roundStops('standard', false).all[0]} do {last(roundStops('standard', false).all)} rund, od {TIME[0]} do {last(TIME)} sekund albo bez limitu, utrudnienia i modyfikatory. W trybach na przetrwanie liczba rund to tylko limit, od {CAP[0]} do {last(CAP)} albo żaden.</li>
          <li><b>Guess Stress.</b> Opcja, w której każdy strzał skraca pozostałym czas, od {STRESS[0]} do {STRESS[1]}%.</li>
          <li><b>Czat.</b> Działa w lobby i w meczu, z naklejkami i {CHAT_REACTION_KEYS.length} szybkimi reakcjami. Wiadomość, która przesadza, zgłosisz jednym kliknięciem.</li>
        </ul>
      </Paper>
    </ReadPage>
  )
}
