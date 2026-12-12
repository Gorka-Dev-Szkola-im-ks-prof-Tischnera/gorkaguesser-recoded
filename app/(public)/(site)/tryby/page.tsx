import Link from 'next/link'
import { sitePageMetadata } from '@/components/site/metadata'
import { MAP_PIXELS_PER_METER, MAX_ROUND_SCORE, ROUNDS_PER_GAME } from '@/lib/constants'
import { DEFAULT_SETTINGS } from '@/lib/gameSettings'
import { plural } from '@/lib/mapCoverage'
import {
  PUZZLE_ASSEMBLED_BONUS,
  PUZZLE_GEMS_ON_PERFECT,
  PUZZLE_MAX_GUESSES,
  PUZZLE_PERFECT_THRESHOLD,
  PUZZLE_SOLVE_THRESHOLD,
  PUZZLE_TILES,
  PUZZLE_COLS,
  PUZZLE_ROWS,
} from '@/lib/puzzle'
import { CHALLENGE_TTL_MS, INVITE_TTL_MS, SEND_LIMITS } from '@/lib/socket/realtimeContract'
import { CHAT_REACTION_KEYS } from '@/lib/versusChat'
import {
  COOP_LEVELS,
  COOP_LEVEL_ORDER,
  MODE_ORDER,
  MODE_RULES,
  QUICK_MATCH_MODES,
  blitzFactor,
  duelMultiplier,
  formatMultiplier,
} from '@/lib/versusModes'
import {
  COMEBACK_ROUNDS,
  GREAT_ROUND_SCORE,
  NARROW_RADIUS_PX,
  POWER_UPS,
  POWER_UP_ORDER,
  STREAK_ROUNDS,
  STREAK_SCORE,
} from '@/lib/versusPowerUps'
import {
  DEFAULT_START_HP,
  EXTRA_TIME_MS,
  LOBBY_COUNTDOWN_MS,
  POWER_UP_MAX_HELD,
  QUICK_MATCH_START_MS,
  hpThreshold,
  type Gamemode,
  type PowerUpKey,
} from '@/lib/versusTypes'
import { cn } from '@/lib/utils'
import { Key } from '../../_shared/GameHotkeys'
import { GUIDE_LINK, GuideH3, GuideTable, WARNING_LINK, guideFooterLinks, pct, plNumber } from '../../_shared/GuideParts'
import {
  LegalItem,
  LegalList,
  LegalP,
  LegalShell,
  LegalTerm,
  LegalWarning,
  type LegalSection,
} from '../../_shared/LegalShell'
import { LegalChip } from '../../_shared/LegalRegistryViews'

/*
 * /tryby: every way to play, from solo and the daily puzzle to the eight
 * online modes, power-ups, quick match and challenges.
 *
 * The mode cards are rendered from lib/versusModes.ts (MODE_RULES), the same
 * table the server sanitises rooms with and the create-room form draws its
 * cards from, so a new mode or a changed gem bonus shows up here by itself.
 * The worked examples (HP thresholds, the duel multiplier, the Blitz factor)
 * call the scoring functions the server uses.
 */

export const metadata = sitePageMetadata({
  title: 'Tryby gry',
  description:
    'Wszystkie tryby GórkaGuessera: solo, Puzzle dnia, Eksploruj i osiem trybów online, a do tego power-upy, szybki mecz, mecze z botami i pojedynki ze znajomymi.',
  path: '/tryby',
})

// From the create-room form (features/versus/CreateRoomModal.tsx, a client
// component): the most players the slider offers, and the start HP range.
// MODE_RULES allows more seats than the form hands out.
const PLAYERS_FORM_MAX = 10
const HP_FORM_MIN = 500
const HP_FORM_MAX = 3000
const HP_FORM_STEP = 250
// The round, time and Guess Stress ranges in the "Ustawienia" item below come
// from the same form: 1 to 20 rounds, 15 to 180 s in steps of 15 or no limit,
// a 3 to 20 cap in the survival modes, and 5 to 75% for Guess Stress.
// From lib/socket/roomState.ts: three random bytes as hex, so six characters.
const ROOM_CODE_CHARS = 6
// From lib/socket/playerCleanup.ts (it imports the database client): how long
// a dropped seat waits, in a match and in an otherwise empty lobby.
const SEAT_GRACE_S = 45
const LOBBY_GRACE_MIN = 3
// From prisma/schema.prisma: the rating a player starts bot matches with.
const BOT_ELO_START = 1000

const s = (ms: number) => Math.round(ms / 1000)

/** Where each mode's card sits on the page; the ids are linked from /faq. */
const MODE_ANCHOR: Record<Gamemode, string> = {
  standard: 'tryb-klasyk',
  health_loss: 'tryb-hp',
  best_score: 'tryb-najlepszy',
  duel: 'tryb-pojedynek',
  blitz: 'tryb-blitz',
  class_teams: 'tryb-klasa',
  coop: 'tryb-weglarz',
  sudden_death: 'tryb-nagla',
}

/* ── Worked numbers, from the server's own functions ───────────────────── */

const HP_ROUNDS = Array.from({ length: 8 }, (_, i) => hpThreshold(i + 1))
/** The first round whose threshold a perfect round cannot reach. */
const BLEED_ROUND = (() => {
  for (let r = 1; r < 50; r++) if (hpThreshold(r) > MAX_ROUND_SCORE) return r
  return 0
})()
/** The round a player who scores nothing runs out of HP at the default start. */
const ZERO_OUT_ROUND = (() => {
  let hp = DEFAULT_START_HP
  for (let r = 1; r < 50; r++) {
    hp -= hpThreshold(r)
    if (hp <= 0) return r
  }
  return 0
})()
const THRESHOLD_GROWTH = Math.round((hpThreshold(2) / hpThreshold(1) - 1) * 100)

const DUEL_FIRST_MULT_ROUND = (() => {
  for (let r = 1; r < 20; r++) if (duelMultiplier(r) > 1) return r
  return 0
})()
const DUEL_EXAMPLE = { round: 5, mine: 300, theirs: 420 }
const DUEL_EXAMPLE_MULT = duelMultiplier(DUEL_EXAMPLE.round)
const DUEL_EXAMPLE_LOSS = Math.round((DUEL_EXAMPLE.theirs - DUEL_EXAMPLE.mine) * DUEL_EXAMPLE_MULT)

const BLITZ_S = MODE_RULES.blitz.fixedTime ?? 20
const BLITZ_MIN = blitzFactor(0, 1)
const BLITZ_HALF = blitzFactor(500, 1000)
const BLITZ_EXAMPLE = 400

const NARROW_M = NARROW_RADIUS_PX / MAP_PIXELS_PER_METER

/* ── Mode cards ─────────────────────────────────────────────────────────── */

/** "2 osoby", "10 osób": the noun follows the number. */
function people(n: number): string {
  return `${n} ${plural(n, 'osoba', 'osoby', 'osób')}`
}

function playersChip(mode: Gamemode): string {
  const r = MODE_RULES[mode]
  const most = Math.min(PLAYERS_FORM_MAX, r.maxPlayers)
  if (r.coop) return `${r.minPlayers - 1} do ${people(most)} i Węglarz`
  if (r.minPlayers === r.maxPlayers) return `dokładnie ${people(r.maxPlayers)}`
  return `${r.minPlayers} do ${people(most)}`
}

function defaultsChips(mode: Gamemode): string[] {
  const r = MODE_RULES[mode]
  const out: string[] = []
  if (r.hp) out.push(`start: ${r.defaults.startHp} HP`)
  if (r.fixedTime) out.push(`rundy po ${r.fixedTime} s`)
  else if (r.roundsAreCap) {
    if (r.defaults.rounds > 0) out.push(`domyślnie limit ${r.defaults.rounds} rund`)
    else if (!r.hp) out.push('domyślnie bez limitu rund')
  } else out.push(`domyślnie ${r.defaults.rounds} rund po ${r.defaults.timePerRound} s`)
  if (r.teams) out.push('co najmniej 2 klasy')
  if (r.coop) out.push(`${COOP_LEVEL_ORDER.length} poziomy trudności`)
  if (r.quickMatch) out.push('szybki mecz')
  if (r.botMatch) out.push('mecz z botem')
  return out
}

/** The longer explanation under each card, with the server's numbers in it. */
const MODE_BODY: Record<Gamemode, React.ReactNode> = {
  standard: (
    <LegalP>
      Wszyscy grają każdą rundę, wygrywa najwyższa suma punktów. Prosto i uczciwie. Klasyk jest jedną z dwóch
      kolejek szybkiego meczu i jednym z trybów, w których zagrasz rankingowy mecz z botem.
    </LegalP>
  ),
  health_loss: (
    <>
      <LegalP>
        Każda runda ma próg punktów. Wynik poniżej progu zabiera Ci brakujące punkty z HP, a przy zerze odpadasz.
        Próg rośnie o {THRESHOLD_GROWTH}% co rundę, a od {BLEED_ROUND}. rundy ({hpThreshold(BLEED_ROUND)}) HP traci
        nawet idealny strzał. Wygrywa ostatnia osoba z HP, a przy limicie rund ta, której zostało najwięcej.
      </LegalP>
      <GuideTable
        caption="Próg w kolejnych rundach"
        head={['Runda', 'Próg punktów']}
        rows={HP_ROUNDS.map((t, i) => [`${i + 1}.`, String(t)])}
      />
      <LegalP>
        Ktoś, kto w ogóle nie trafia, przy {DEFAULT_START_HP} HP odpada w {ZERO_OUT_ROUND}. rundzie. Host może
        ustawić start od {HP_FORM_MIN} do {HP_FORM_MAX} HP, co {HP_FORM_STEP}.
      </LegalP>
    </>
  ),
  best_score: (
    <LegalP>
      Po każdej rundzie odpada najsłabszy wynik. Gdy na dnie jest remis, odpadają wszyscy z tym wynikiem, chyba że
      remisują wszyscy w grze: wtedy nikt. Wygrywa ostatnia osoba w grze. Nie trzeba wygrywać rund, wystarczy nie
      być na samym dole.
    </LegalP>
  ),
  duel: (
    <>
      <LegalP>
        Jeden na jednego, każdy zaczyna z {DEFAULT_START_HP} HP. Osoba ze słabszym wynikiem w rundzie traci tyle
        HP, ile wynosi różnica punktów. Od {DUEL_FIRST_MULT_ROUND}. rundy różnica jest mnożona: razy{' '}
        {formatMultiplier(duelMultiplier(4))} w rundach 4 i 5, razy {formatMultiplier(duelMultiplier(6))} w rundach 6
        i 7, i tak dalej co dwie rundy o pół. Przykład: w {DUEL_EXAMPLE.round}. rundzie masz {DUEL_EXAMPLE.mine}, rywal{' '}
        {DUEL_EXAMPLE.theirs}, więc tracisz {DUEL_EXAMPLE.theirs - DUEL_EXAMPLE.mine} razy{' '}
        {formatMultiplier(DUEL_EXAMPLE_MULT)}, czyli {DUEL_EXAMPLE_LOSS} HP.
      </LegalP>
      <LegalP>Pojedynek to też tryb wyzwań między znajomymi i drugi tryb rankingowych meczów z botem.</LegalP>
    </>
  ),
  blitz: (
    <LegalP>
      Każda runda trwa {BLITZ_S} sekund i tego nie da się zmienić. Im szybciej strzelisz, tym więcej punktów
      zostaje: wynik jest mnożony przez liczbę od 1 (strzał od razu) do {plNumber(BLITZ_MIN)} (strzał w ostatniej
      chwili). Na przykład {BLITZ_EXAMPLE} punktów przy połowie czasu na zegarze daje{' '}
      {Math.round(BLITZ_EXAMPLE * BLITZ_HALF)}. W Blitzu nie ma power-upa {POWER_UPS.extra_time.label}.
    </LegalP>
  ),
  class_teams: (
    <LegalP>
      Grasz za swoją klasę. Klasę gra bierze z Twojego konta (ze szkolnego konta albo z klasy, do której dołączysz w
      grze), a kto jej nie ma, wybiera ją w lobby. W każdej rundzie klasa dostaje średnią swoich graczy (brak
      strzału liczy się jako 0), a wygrywa klasa z większą sumą średnich. Średnia, a nie suma, więc
      pięcioosobowa klasa nie wygrywa z dwuosobową samą liczebnością. Remis na szczycie nie daje zwycięzcy.
    </LegalP>
  ),
  coop: (
    <>
      <LegalP>
        Wszyscy razem przeciw botowi Węglarzowi. W każdej rundzie średnia drużyny staje do jego wyniku, a wygrywa
        większa suma. Ten tryb nie zmienia rankingu. Host wybiera poziom:
      </LegalP>
      <LegalList>
        {COOP_LEVEL_ORDER.map((lvl) => (
          <LegalItem key={lvl}>
            <LegalTerm>„{COOP_LEVELS[lvl].label}”:</LegalTerm> {COOP_LEVELS[lvl].hint}
          </LegalItem>
        ))}
      </LegalList>
    </>
  ),
  sudden_death: (
    <LegalP>
      Złe piętro albo brak strzału i odpadasz, a dalej oglądasz mecz jako widz. Poza tym punkty liczą się jak w
      Klasyku. Jeśli w jednej rundzie pomylą się wszyscy, którzy jeszcze grają, nikt nie odpada. Wygrywa ostatnia
      osoba w grze, a przy limicie rund ta z największą liczbą punktów.
    </LegalP>
  ),
}

function ModeCard({ mode, index }: { mode: Gamemode; index: number }) {
  const r = MODE_RULES[mode]
  const gem = r.gemBonus > 0 ? `+${r.gemBonus}% diamentów${r.gemBonusWinnersOnly ? ' dla zwycięzców' : ''}` : null
  return (
    <section
      id={MODE_ANCHOR[mode]}
      aria-labelledby={`${MODE_ANCHOR[mode]}-h`}
      className={cn(
        'flex scroll-mt-24 flex-col gap-2.5 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3.5 shadow-[3px_3px_0_var(--gg-shadow)]',
        index % 2 ? 'md:rotate-[0.4deg]' : 'md:-rotate-[0.4deg]',
      )}
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 id={`${MODE_ANCHOR[mode]}-h`} className="m-0 font-display text-[19px] uppercase tracking-[1px] text-[var(--gg-ink)]">
          {r.label}
        </h3>
        <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">{r.short}</span>
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="W skrócie">
        <li>
          <LegalChip>{playersChip(mode)}</LegalChip>
        </li>
        {defaultsChips(mode).map((c) => (
          <li key={c}>
            <LegalChip>{c}</LegalChip>
          </li>
        ))}
        {gem && (
          <li>
            <LegalChip tone="consent">{gem}</LegalChip>
          </li>
        )}
      </ul>
      {MODE_BODY[mode]}
    </section>
  )
}

/* ── Power-ups ──────────────────────────────────────────────────────────── */

const POWER_UP_BODY: Record<PowerUpKey, string> = {
  extra_time: `dostajesz ${s(EXTRA_TIME_MS)} sekund więcej na tę rundę, a pozostali grają na zwykłym zegarze. Nie działa w Blitzu ani w pokojach bez limitu czasu.`,
  floor_hint: 'pokazuje, na którym piętrze jest cel tej rundy.',
  narrow: `rysuje na mapie koło o promieniu ${plNumber(NARROW_M)} metrów, w którym na pewno jest cel. Piętra nie zdradza.`,
  shield: `następna utrata HP (próg albo cios w pojedynku) nic Ci nie zabierze. Tylko w trybach ${MODE_RULES.health_loss.label} i ${MODE_RULES.duel.label}.`,
  clear_view:
    'zdejmuje z Twojej panoramy efekty obrazu (na przykład Pikselowane albo Mgłę Wojny) do końca rundy. Tylko w pokojach, które grają z takim efektem.',
}

const SECTIONS: LegalSection[] = [
  {
    id: 'solo',
    title: 'Solo',
    content: (
      <>
        <LegalP>
          Klasyczna gra w pojedynkę: kilka panoram, plan szkoły i zegar. Domyślnie {DEFAULT_SETTINGS.rounds} rund po
          minucie, ale przed grą zmienisz liczbę rund (od 1 do 10), czas (od 15 sekund do bez limitu), utrudnienia i
          modyfikatory. Za trudniejsze ustawienia dostajesz więcej XP, monet albo diamentów. Szczegóły są w{' '}
          <Link href="/jak-grac#ustawienia" className={GUIDE_LINK}>
            poradniku
          </Link>
          .
        </LegalP>
        <LegalP>
          Z kontem gra solo daje XP, monety, punkty karnetu sezonu i punkty Twojej klasy. Bez konta grasz w{' '}
          <Link href="/guest-game" className={GUIDE_LINK}>
            grę dla gości
          </Link>
          : {ROUNDS_PER_GAME} rund na tych samych zasadach, tylko bez nagród.
        </LegalP>
      </>
    ),
  },
  {
    id: 'puzzle',
    title: 'Puzzle dnia',
    content: (
      <>
        <LegalP>
          Codziennie nowa układanka z jednej panoramy. Kadr ze zdjęcia jest pocięty na {PUZZLE_TILES} kawałków o
          postrzępionych brzegach ({PUZZLE_COLS} na {PUZZLE_ROWS}) i rozrzucony po tablicy. Kawałki przeciągasz, a
          tablicę przesuwasz i przybliżasz, także palcami na telefonie. U góry biegnie zegar.
        </LegalP>
        <LegalList>
          <LegalItem>
            <LegalTerm>Zgadujesz od pierwszej sekundy.</LegalTerm> Masz {PUZZLE_MAX_GUESSES} próby, żeby wskazać
            miejsce na planie. Układanie nie jest obowiązkowe, ale ułożony obrazek dokłada{' '}
            {pct(PUZZLE_ASSEMBLED_BONUS)}% do nagrody.
          </LegalItem>
          <LegalItem>
            <LegalTerm>„Obróć kamerę”.</LegalTerm> Raz na podejście możesz wziąć drugi kadr z tej samej panoramy,
            skierowany w inną stronę. Przydaje się, gdy pierwszy pokazuje gołą ścianę. Zegar biegnie dalej.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Kiedy dzień jest rozwiązany.</LegalTerm> Od {PUZZLE_SOLVE_THRESHOLD} punktów. Nagroda rośnie z
            celnością i maleje z każdą kolejną próbą, a trafienie za pierwszym razem prawie w punkt (
            {PUZZLE_PERFECT_THRESHOLD} i więcej) dokłada {PUZZLE_GEMS_ON_PERFECT} diamenty. Nieudane podejście też coś
            daje, ale niewiele.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Po wszystkim</LegalTerm> otwiera się cała panorama, z której wycięto kawałki, obok planu z Twoją
            pinezką i prawdziwym miejscem. Są dwie tablice wyników: znajomi i wszyscy, którzy grali tego dnia. Gdy
            podejście się kończy, dostajesz też skrzynkę, nawet jeśli dzień nie jest rozwiązany.
          </LegalItem>
        </LegalList>
        <LegalP>
          Puzzle dnia wymaga konta.{' '}
          <Link href="/puzzle" className={GUIDE_LINK}>
            Otwórz dzisiejszą układankę
          </Link>
          .
        </LegalP>
      </>
    ),
  },
  {
    id: 'eksploruj',
    title: 'Eksploruj',
    content: (
      <>
        <LegalP>
          Spacer po szkole bez zegara i bez punktów. Działa także bez konta, bo jest pomyślany dla osób nowych w szkole,
          które szukają swojej sali.{' '}
          <Link href="/lern-map" className={GUIDE_LINK}>
            Otwórz Eksploruj
          </Link>
          .
        </LegalP>
        <LegalList>
          <LegalItem>
            <LegalTerm>Strzałki na podłodze.</LegalTerm> W widoku 360° chodzisz po strzałkach, jak w Street View. Każda
            ma podpis, dokąd prowadzi. Kliknij strzałkę albo podłogę w jej kierunku, a kamera przejdzie dalej.
          </LegalItem>
          <LegalItem>
            <LegalTerm>„Jak dojść do…”.</LegalTerm> Wpisz salę, a gra wyznaczy najkrótszą trasę, ze schodami
            włącznie, i poprowadzi Cię krok po kroku.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Plan, który idzie z Tobą.</LegalTerm> Na planie widać, gdzie stoisz i w którą stronę patrzysz.
            Stuknięcie w salę otwiera najlepszą panoramę, od razu zwróconą w jej stronę. Punkty kontrolne na planie
            przenoszą Cię od razu w dane miejsce.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Na telefonie</LegalTerm> w rogu widoku 360° jest mały okrągły plan, który po stuknięciu
            otwiera duży. Telefony dostają też lżejsze wersje zdjęć, żeby szybciej się ładowały.
          </LegalItem>
        </LegalList>
      </>
    ),
  },
  {
    id: 'online',
    title: 'Gra online: jak działa pokój',
    content: (
      <>
        <LegalP>
          Online gracie w pokojach. Każdy pokój ma kod z {ROOM_CODE_CHARS} znaków i mieści do {PLAYERS_FORM_MAX}{' '}
          osób. Gospodarz pokoju (host) najpierw wybiera tryb, a potem widzi tylko ustawienia tego trybu, z zasadą w
          jednym zdaniu. Gra online wymaga konta.
        </LegalP>
        <LegalList>
          <LegalItem>
            <LegalTerm>Start.</LegalTerm> Gdy dwie osoby są gotowe, rusza {s(LOBBY_COUNTDOWN_MS)} sekund odliczania.
            Gdy gotowe są wszystkie osoby, gra startuje od razu, po krótkim 3, 2, 1.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Rozłączenie.</LegalTerm> Twoje miejsce czeka {SEAT_GRACE_S} sekund, więc odświeżenie strony
            albo chwilowy brak zasięgu nie wyrzuca Cię z meczu. Kiedy w lobby nie ma nikogo poza Tobą, miejsce czeka
            nawet {LOBBY_GRACE_MIN} minuty, żeby zdążyć wysłać komuś link.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Ustawienia.</LegalTerm> Od 1 do 20 rund, czas od 15 do 180 sekund (co 15 sekund) albo bez
            limitu, utrudnienia i modyfikatory. W trybach na przetrwanie liczba rund to tylko limit, od 3 do 20
            albo bez limitu, bo mecz trwa do ostatniej osoby w grze.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Guess Stress.</LegalTerm> Opcja pokoju, w której każdy strzał skraca pozostałym czas o
            ustawiony procent, od 5 do 75%.
          </LegalItem>
          <LegalItem>
            <LegalTerm>Czat.</LegalTerm> W lobby i w meczu działa czat z naklejkami i {CHAT_REACTION_KEYS.length}{' '}
            szybkimi reakcjami. Wiadomość, która przesadza, zgłosisz moderacji jednym kliknięciem.
          </LegalItem>
        </LegalList>
      </>
    ),
  },
  {
    id: 'tryby-online',
    title: `${MODE_ORDER.length} trybów online`,
    content: (
      <>
        <LegalP>
          Każdy tryb ma własne zasady i własną premię w diamentach. Wszystkie liczby poniżej to ustawienia domyślne,
          które host może zmienić, chyba że tryb mówi inaczej.
        </LegalP>
        <div className="flex flex-col gap-3.5">
          {MODE_ORDER.map((m, i) => (
            <ModeCard key={m} mode={m} index={i} />
          ))}
        </div>
      </>
    ),
  },
  {
    id: 'power-upy',
    title: 'Power-upy',
    content: (
      <>
        <LegalP>
          Power-upy to jednorazowe pomoce w meczach online. Nie kupuje się ich: zdobywasz je w trakcie meczu i znikają,
          gdy mecz się kończy.
        </LegalP>
        <LegalList>
          {POWER_UP_ORDER.map((k) => (
            <LegalItem key={k}>
              <LegalTerm>{POWER_UPS[k].label}:</LegalTerm> {POWER_UP_BODY[k]}
            </LegalItem>
          ))}
        </LegalList>
        <GuideH3>Jak je zdobyć</GuideH3>
        <LegalP>Po każdej rundzie gra sprawdza, czy należy Ci się power-up. Dostajesz go za jedno z trzech:</LegalP>
        <LegalList>
          <LegalItem>{GREAT_ROUND_SCORE} albo więcej punktów w jednej rundzie,</LegalItem>
          <LegalItem>
            {STREAK_ROUNDS} rundy z rzędu po {STREAK_SCORE} albo więcej,
          </LegalItem>
          <LegalItem>
            {COMEBACK_ROUNDS} razy ostatnie miejsce w tabeli meczu (nie muszą być z rzędu), czyli na odrobienie strat.
          </LegalItem>
        </LegalList>
        <LegalP>
          Najwyżej jeden na rundę, a za ostatnią rundę meczu już nic. Pokój rozdaje tylko te power-upy, które mają w
          nim sens, więc nikt nie trzyma bezużytecznego.
        </LegalP>
        <GuideH3>Jak ich używać</GuideH3>
        <LegalList>
          <LegalItem>
            Na komputerze <Key>Q</Key> używa pierwszego, a <Key>E</Key> drugiego. Na telefonie stukasz w tackę nad
            przyciskiem mapy.
          </LegalItem>
          <LegalItem>
            Trzymasz najwyżej {POWER_UP_MAX_HELD} naraz i używasz jednego na rundę. Z pełną kieszenią nie zdobywasz
            kolejnych, dopóki czegoś nie użyjesz.
          </LegalItem>
          <LegalItem>
            Rywale widzą tylko, że ktoś użył power-upa. Nie wiedzą, którego, i nie widzą Twojej podpowiedzi ani
            tarczy.
          </LegalItem>
        </LegalList>
        <GuideH3>Jak je wyłączyć</GuideH3>
        <LegalList>
          <LegalItem>
            Host własnego pokoju może wyłączyć power-upy dla całego pokoju. W pokoju zrobionym przez „Stwórz pokój” są
            domyślnie włączone.
          </LegalItem>
          <LegalItem>Szybki mecz gra bez power-upów, a rankingowe mecze z botem nigdy ich nie mają.</LegalItem>
          <LegalItem>
            Przełącznik „Power-upy w grach online” w Ustawieniach wyłącza je dla Twojego konta we wszystkich pokojach.
            Pełne zasady są w{' '}
            <Link href="/regulamin#power-upy" className={GUIDE_LINK}>
              regulaminie
            </Link>
            .
          </LegalItem>
        </LegalList>
      </>
    ),
  },
  {
    id: 'szybki-mecz',
    title: 'Szybki mecz, własny pokój i boty',
    content: (
      <>
        <GuideH3>Szybki mecz</GuideH3>
        <LegalP>
          Najszybsza droga do gry z kimś. Są {QUICK_MATCH_MODES.length} kolejki:{' '}
          {QUICK_MATCH_MODES.map((m) => MODE_RULES[m].label).join(' i ')}. Klasyk to {MODE_RULES.standard.defaults.rounds}{' '}
          rund po {MODE_RULES.standard.defaults.timePerRound} sekund. Gra łączy Cię z jedną osobą, obie od razu są
          gotowe i mecz startuje po {s(QUICK_MATCH_START_MS)} sekundach. Ustawienia są stałe, bez modyfikatorów i bez
          power-upów, i nikt ich nie zmienia.
        </LegalP>
        <GuideH3>Własny pokój</GuideH3>
        <LegalP>
          Przyciskiem „Stwórz pokój” zakładasz pokój z wybranym trybem i ustawieniami. Pokój może być publiczny,
          widoczny na liście pokoi, albo prywatny: do prywatnego wejdzie tylko ktoś, kto zna kod. Kod albo link
          wysyłasz ekipie. Jeśli nie jesteś hostem, możesz kliknąć „Zaproponuj” i podesłać hostowi swoje ustawienia.
        </LegalP>
        <GuideH3>Mecze z botami</GuideH3>
        <LegalP>
          W trybach{' '}
          {MODE_ORDER.filter((m) => MODE_RULES[m].botMatch)
            .map((m) => MODE_RULES[m].label)
            .join(' i ')}{' '}
          zagrasz jeden na jednego z botem z drabinki. Za te mecze masz ranking ELO, który zaczyna się od{' '}
          {BOT_ELO_START}. Boty mają stały ranking, więc zmienia się tylko Twój.
        </LegalP>
      </>
    ),
  },
  {
    id: 'pojedynki',
    title: 'Pojedynki i zaproszenia od znajomych',
    content: (
      <>
        <LegalP>
          Po zalogowaniu widzisz, kto jest online, kto siedzi w lobby, a kto jest w grze. Z listy osób online możesz
          zrobić dwie rzeczy:
        </LegalP>
        <LegalList>
          <LegalItem>
            <LegalTerm>„Wyzwij”</LegalTerm> wysyła wyzwanie na pojedynek. Druga osoba ma {s(CHALLENGE_TTL_MS)} sekund,
            żeby je przyjąć, a po przyjęciu otwiera się prywatny Pojedynek. Jeśli akurat grasz rundę solo, wyzwanie
            czeka jako „Pojedynek czeka” i nie wyrywa Cię z gry.
          </LegalItem>
          <LegalItem>
            <LegalTerm>„Zaproś znajomych”</LegalTerm> w Twoim pokoju ściąga do niego znajomych, którzy są online.
            Zaproszenie żyje do {Math.round(INVITE_TTL_MS / 60_000)} minut i wygasa wcześniej, gdy pokój wystartuje
            albo się zamknie. Kto jest offline, znajdzie zaproszenie w powiadomieniach.
          </LegalItem>
        </LegalList>
        <LegalP>
          Wyzwań wyślesz najwyżej {SEND_LIMITS.challenge.perMinute} na minutę i {SEND_LIMITS.challenge.perHour} na
          godzinę, a zaproszeń {SEND_LIMITS.invite.perMinute} na minutę i {SEND_LIMITS.invite.perHour} na godzinę. W
          Ustawieniach zdecydujesz, czy pokazywać, że jesteś online, i kto może Cię zapraszać: wszyscy, tylko znajomi
          albo nikt. Zablokowana osoba nie zobaczy Cię nigdzie, a Ty jej. Jedno konto może być naraz tylko w jednym
          meczu.
        </LegalP>
      </>
    ),
  },
]

export default function TrybyPage() {
  return (
    <LegalShell
      title="Tryby gry"
      intro={`W GórkaGuessera grasz w pojedynkę, raz dziennie w układankę, na spokojnie w Eksploruj albo online z innymi. Online jest ${MODE_ORDER.length} trybów, każdy z własnymi zasadami, a do tego power-upy, pojedynki i zaproszenia od znajomych.`}
      sections={SECTIONS}
      warning={
        <LegalWarning>
          Masz pytanie o tryb, którego tu nie ma? Zajrzyj do{' '}
          <Link href="/faq" className={WARNING_LINK}>
            najczęstszych pytań
          </Link>{' '}
          albo{' '}
          <Link href="/versus" className={WARNING_LINK}>
            otwórz grę online
          </Link>
          .
        </LegalWarning>
      }
      footerLinks={guideFooterLinks('/tryby')}
    />
  )
}
