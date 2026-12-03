import { redirect } from 'next/navigation'
import Link from 'next/link'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import Footer from '@/components/Footer'
import { GG_FLOOR_ART, ggArt, ggIcon, ggPanoStrip, ggSvg } from '@/lib/ggAssets'
import { MAX_ROUND_SCORE, ROUNDS_PER_GAME } from '@/lib/constants'
import {
  GGButton,
  GGChip,
  GGDotWash,
  GGHeading,
  GGMarquee,
  GGMeta,
  GGNum,
  GGScrim,
  GGSectionHeading,
  GGStepNumber,
  GGSticker,
  GGSurface,
} from '@/components/gg'

/*
 * The logged-out landing page — the first (and often only) screen a crawler,
 * a new player or a reviewer sees. It carries the full explanation of the
 * game on purpose: what it is, how one round runs, what the modes are and
 * what a player earns. No ad units live here: a promo page for signed-out
 * visitors is not a publisher-content surface.
 */

const MAX_GAME_SCORE = ROUNDS_PER_GAME * MAX_ROUND_SCORE

/** One numbered step of the round explainer. */
const STEPS: {
  title: string
  body: string
  tone: 'pink' | 'yellow' | 'lime' | 'purple' | 'cyan'
}[] = [
  {
    title: 'Ląduje panorama',
    body: 'Runda startuje w losowo wybranym punkcie szkoły — korytarz, sala, klatka schodowa, szatnia albo hala. Przeciągasz kursorem, żeby się rozejrzeć dookoła, i przybliżasz kółkiem myszy, tak jak w mapach ulic.',
    tone: 'pink',
  },
  {
    title: 'Szukasz wskazówek',
    body: 'Nikt nie poda Ci nazwy sali. Zostają detale: numer na drzwiach, kolor lamperii, gablota z pucharami, gaśnica, układ okien, widok na boisko albo na parking. Z tego składasz odpowiedź.',
    tone: 'yellow',
  },
  {
    title: 'Wybierasz piętro',
    body: 'Pod panoramą otwierasz plan budynku i przełączasz się między piętrami P1–P5 oraz halą WF. To najważniejsza decyzja rundy: nietrafione piętro oznacza zero punktów, nawet jeśli pinezka stoi idealnie.',
    tone: 'lime',
  },
  {
    title: 'Stawiasz pinezkę',
    body: 'Klikasz miejsce, w którym Twoim zdaniem stał fotograf, i zatwierdzasz strzał. Liczy się odległość w linii prostej — trafienie w promień kilkudziesięciu pikseli traktujemy jako strzał perfekcyjny.',
    tone: 'purple',
  },
  {
    title: 'Zgarniasz punkty',
    body: `Podsumowanie pokazuje prawidłowy punkt, Twój dystans i wynik — do ${MAX_ROUND_SCORE} punktów za rundę. Po ${ROUNDS_PER_GAME} rundach dostajesz wynik końcowy (maksymalnie ${MAX_GAME_SCORE}), monety i doświadczenie.`,
    tone: 'cyan',
  },
]

/** What a signed-in player collects. */
const REWARDS = [
  {
    icon: ggArt('coin'),
    title: 'Monety',
    tone: 'var(--gg-yellow)',
    body: 'Podstawowa waluta. Do portfela wpada 10% zdobytych punktów, więc dobra gra na 2000 punktów to około 200 monet. Za monety kupujesz kosmetyki i boostery w sklepie.',
    tilt: '-rotate-[0.6deg]',
  },
  {
    icon: ggArt('gem'),
    title: 'Gemy',
    tone: 'var(--gg-cyan)',
    body: 'Waluta rzadsza. Sypią się za trudne modyfikatory w Versusie, questy, kody promocyjne i poziomy karnetu. Płacisz nimi za rzeczy, których nie kupisz za monety.',
    tilt: 'rotate-[0.5deg]',
  },
  {
    icon: ggArt('xpOrb'),
    title: 'Doświadczenie i poziomy',
    tone: 'var(--gg-purple)',
    body: 'Za każdą zdobytą monetę dostajesz punkt doświadczenia. Kolejne poziomy odblokowują nagrody, podbijają Cię w rankingu i decydują o miejscu na liście najlepszych graczy.',
    tilt: '-rotate-[0.4deg]',
  },
  {
    icon: ggIcon('fun', 'gift'),
    title: 'Karnet sezonowy',
    tone: 'var(--gg-lime)',
    body: 'Sezon 2026/2027 to 25 nagród rozłożonych na poziomach od 5 do 50: monety, gemy, ramki awatara, motywy profilu i boostery. Odbierasz je za granie, nie za pieniądze.',
    tilt: 'rotate-[0.7deg]',
  },
  {
    icon: ggIcon('object', 'shopping-cart'),
    title: 'Sklep i personalizacja',
    tone: 'var(--gg-pink)',
    body: 'Ramki awatara, motywy profilu, tytuły przy nicku, czcionki oraz boostery monet i doświadczenia. Kosmetyki zostają na stałe, boostery działają przez określony czas.',
    tilt: '-rotate-[0.5deg]',
  },
  {
    icon: ggIcon('fun', 'trophy'),
    title: 'Ranking i questy',
    tone: 'var(--gg-orange)',
    body: 'Codzienne i tygodniowe questy dorzucają walutę za konkretne cele, a globalny ranking pokazuje, kto na Górce naprawdę wie, gdzie stoi która gaśnica.',
    tilt: 'rotate-[0.4deg]',
  },
]

/** Straight answers to the things people ask before rejestracją. */
const FAQ = [
  {
    q: 'Czy muszę mieć konto, żeby zagrać?',
    a: 'Nie. Tryb gościa daje pełną, pięciorundową grę bez rejestracji — wystarczy przeglądarka. Konto przydaje się dopiero wtedy, gdy chcesz, żeby wynik, monety, poziom i miejsce w rankingu zostały zapisane.',
  },
  {
    q: 'Czy gra jest darmowa?',
    a: 'Tak, w całości. Utrzymują ją reklamy, a walutę zdobywasz grając. W sklepie sprzedajemy wyłącznie kosmetyki i boostery — nic, co dawałoby przewagę w zgadywaniu.',
  },
  {
    q: 'Skąd biorą się panoramy?',
    a: 'Fotografujemy szkołę sami, kadr po kadrze, a gracze mogą zgłaszać własne lokalizacje. Każde zgłoszenie przechodzi przez moderację i dopiero wtedy trafia do puli losowanych rund.',
  },
  {
    q: 'Na czym to działa?',
    a: 'Na telefonie, tablecie i komputerze, w zwykłej przeglądarce. Nie ma nic do pobierania ani instalowania — panorama obraca się dotykiem tak samo jak myszą.',
  },
  {
    q: 'Da się grać ze znajomymi?',
    a: 'Tak. W trybie Versus host zakłada pokój i rozdaje kod, a reszta dołącza jednym kliknięciem. Możesz też wskoczyć do publicznego pokoju z listy albo ustawić się w kolejce szybkiej gry.',
  },
]

export default async function RootPage() {
  const session = await auth()
  if (session) redirect('/home')

  /* Real numbers beat marketing adjectives — but the landing page must survive
     a database hiccup, so both counters fall back to static copy. */
  const [panoramaCount, playerCount] = await Promise.all([
    prisma.panorama.count({ where: { isActive: true } }).catch(() => null),
    prisma.user.count().catch(() => null),
  ])

  const nf = (n: number) => n.toLocaleString('pl-PL')
  const panoramaLabel = panoramaCount && panoramaCount > 0 ? `${nf(panoramaCount)} panoram` : 'Rosnąca baza panoram'
  const playerLabel = playerCount && playerCount > 0 ? `${nf(playerCount)} graczy` : 'Rosnąca ekipa graczy'

  const hero = ggArt('bgSolo')
  const logo = ggArt('logo')

  return (
    <div className="flex min-h-screen flex-col">
      {/* ── GUEST NAV ─────────────────────────────────────────────────────── */}
      <nav className="flex items-center gap-4 border-b-4 border-[var(--gg-edge)] bg-[var(--gg-deep)] px-4 py-2.5 sm:px-[22px]">
        <Link href="/" className="flex flex-none items-center gap-2.5 no-underline">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logo}
            alt="Górka Guesser"
            draggable={false}
            className="h-10 w-auto -rotate-2 sm:h-11"
            style={{ filter: 'drop-shadow(3px 3px 0 rgb(0 0 0 / 0.45))' }}
          />
          <GGChip tone="yellow" className="hidden rotate-2 px-2 py-0.5 text-[9px] sm:inline-flex">
            2026/2027
          </GGChip>
        </Link>

        <div className="hidden flex-1 items-center justify-center gap-1.5 md:flex">
          <span className="-rotate-[1.5deg] border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3.5 py-1.5 font-ui text-sm font-bold uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.4)]">
            Główna
          </span>
          <a
            href="#jak-grac"
            className="px-3.5 py-1.5 font-ui text-sm font-bold uppercase tracking-[1px] text-[#C2B2D8] no-underline transition-colors hover:text-[var(--gg-yellow)]"
          >
            Jak grać
          </a>
          <Link
            href="/leaderboard"
            className="px-3.5 py-1.5 font-ui text-sm font-bold uppercase tracking-[1px] text-[#C2B2D8] no-underline transition-colors hover:text-[var(--gg-yellow)]"
          >
            Ranking
          </Link>
          <Link
            href="/shop"
            className="px-3.5 py-1.5 font-ui text-sm font-bold uppercase tracking-[1px] text-[#C2B2D8] no-underline transition-colors hover:text-[var(--gg-yellow)]"
          >
            Sklep
          </Link>
        </div>

        <div className="ml-auto flex flex-none items-center gap-2.5 md:ml-0">
          <Link
            href="/login"
            className="gg-chrome inline-flex items-center gap-2 px-4 py-2 font-display text-[13px] uppercase tracking-[1px] no-underline"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ggSvg('log-in')} alt="" aria-hidden draggable={false} className="w-4" />
            <span className="hidden sm:inline">Zaloguj się</span>
          </Link>
          <Link
            href="/register"
            className="-rotate-1 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4 py-2 font-display text-[13px] uppercase tracking-[1px] text-white no-underline shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5"
            style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
          >
            <span className="hidden sm:inline">Zarejestruj się</span>
            <span className="sm:hidden">Rejestracja</span>
          </Link>
        </div>
      </nav>

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <header className="relative overflow-hidden border-b-4 border-[var(--gg-edge)] bg-[#0d060f]">
        <span
          aria-hidden
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url('${hero}')` }}
        />
        <GGScrim from="rgb(11 7 19 / 0.6)" to="rgb(11 7 19 / 0.88)" />
        <GGDotWash />

        <GGSticker art="balloon" rotate={8} float={4} className="absolute right-[5%] top-[9%] w-[clamp(5.5rem,10vw,9.5rem)]" />
        <GGSticker art="cd" float={4.6} delay={0.4} className="absolute bottom-[26%] left-[4%] w-[clamp(5rem,9vw,8.5rem)]" />
        <GGSticker art="star" rotate={-12} float={3.4} delay={0.2} className="absolute right-[13%] top-[54%] hidden w-24 lg:block" />

        <div className="relative mx-auto flex max-w-[1180px] flex-col items-center gap-5 px-5 pb-28 pt-16 text-center sm:px-[clamp(1.25rem,4vw,2.75rem)]">
          <GGChip tone="lime" tilt className="shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.35)]">
            <span className="h-2 w-2 rounded-full bg-[#141118]" style={{ animation: 'ggpulse 1.6s infinite' }} />
            Otwarta beta · {panoramaLabel}
          </GGChip>

          <h1 className="m-0 flex flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logo}
              alt="Górka Guesser"
              draggable={false}
              className="w-[min(520px,84vw)] -rotate-2"
              style={{ filter: 'drop-shadow(0 14px 22px rgb(0 0 0 / 0.45))' }}
            />
            <span className="sr-only">
              Górka Guesser — szkolna gra w zgadywanie miejsc na podstawie panoram 360°
            </span>
          </h1>

          <p
            className="m-0 max-w-[620px] font-ui text-[17px] leading-relaxed text-[#FBEFFF]"
            style={{ textShadow: '0 2px 0 rgb(0 0 0 / 0.4)' }}
          >
            Wrzucamy Cię w losową panoramę 360° z korytarzy, sal i zakamarków Górki. Twoje zadanie:
            rozpoznać miejsce, wybrać właściwe piętro i wbić pinezkę dokładnie tam, gdzie stał fotograf.
            {' '}{ROUNDS_PER_GAME} rund, do {nf(MAX_GAME_SCORE)} punktów, zero instalowania czegokolwiek.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <GGChip tone="cream">{ROUNDS_PER_GAME} rund w grze</GGChip>
            <GGChip tone="cream">do {MAX_ROUND_SCORE} pkt za rundę</GGChip>
            <GGChip tone="cream">2 budynki · 5 pięter</GGChip>
            <GGChip tone="cream">solo i versus</GGChip>
            <GGChip tone="cream">za darmo</GGChip>
          </div>

          <div className="mt-1 flex flex-wrap items-center justify-center gap-4">
            <GGButton as={Link} href="/guest-game" size="lg">
              Graj jako gość
            </GGButton>
            <Link
              href="/register"
              className="gg-chrome inline-flex items-center px-7 py-3.5 font-display text-[15px] uppercase tracking-[2px] no-underline"
            >
              Zarejestruj się
            </Link>
          </div>

          <Link
            href="/login"
            className="font-mono text-xs font-bold uppercase tracking-[1px] text-[#C2B2D8] no-underline hover:text-[var(--gg-yellow)]"
          >
            Masz konto? Zaloguj się →
          </Link>
        </div>

        <GGMarquee className="absolute inset-x-0 bottom-0 border-b-0">
          Górka Guesser ✶ Zgadnij gdzie to ✶ Panoramy 360° ✶ Graj za darmo ✶ Zero nudy ✶&nbsp;
        </GGMarquee>
      </header>

      <main id="tresc" tabIndex={-1} className="mx-auto flex w-full max-w-[1180px] flex-col gap-16 px-4 pb-24 pt-14 sm:px-[clamp(1rem,4vw,2.5rem)]">

        {/* ── 01 · CZYM TO JEST ──────────────────────────────────────────── */}
        <section>
          <GGSectionHeading index="01" title="Czym jest Górka Guesser?" />

          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div className="flex flex-col gap-4">
              <p className="m-0 font-ui text-[15px] leading-relaxed text-[var(--gg-muted)]">
                Górka Guesser to gra w rozpoznawanie miejsc, zamknięta w jednej szkole. Zamiast całego
                świata dostajesz Górkę: dwa budynki, pięć pięter, sale lekcyjne, korytarze, klatki
                schodowe, szatnie i halę — czyli wszystkie te miejsca, obok których przechodzisz
                codziennie i nigdy im się nie przyglądasz.
              </p>
              <p className="m-0 font-ui text-[15px] leading-relaxed text-[var(--gg-muted)]">
                Każda runda zaczyna się od panoramy 360°, którą obracasz i przybliżasz jak zdjęcie z
                mapy. Nie ma podpisu z nazwą sali ani strzałki na planie. Są za to detale: numer na
                drzwiach, wysokość lamperii, rodzaj podłogi, gablota, kaloryfer pod oknem i to, co widać
                na zewnątrz. Reszta to Twoja pamięć korytarzy.
              </p>
              <p className="m-0 font-ui text-[15px] leading-relaxed text-[var(--gg-muted)]">
                Grasz w przeglądarce — na telefonie w drodze do domu i na komputerze na przerwie.
                Pierwszą grę odpalasz bez zakładania konta; konto ma sens dopiero wtedy, gdy chcesz
                zbierać punkty, walutę, poziomy i miejsce w rankingu.
              </p>

              <div className="mt-1 grid grid-cols-3 gap-3">
                {[1, 3, 5].map((n) => (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    key={n}
                    src={ggPanoStrip(n)}
                    alt={`Przykładowy kadr z panoramy szkoły numer ${n}`}
                    draggable={false}
                    className="h-28 w-full rounded-[4px] border-[3px] border-[var(--gg-edge)] object-cover shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] sm:h-36"
                    style={{ transform: `rotate(${n === 3 ? 0.6 : -0.5}deg)` }}
                  />
                ))}
              </div>
            </div>

            <GGSurface tilt="r" className="flex flex-col gap-3.5 p-5">
              <div className="flex items-center gap-3">
                <GGSticker art="blobThinking" rotate={-6} float={4.2} className="w-[84px] flex-none" />
                <div>
                  <h3 className="m-0 font-display text-xl uppercase tracking-[1px] text-[var(--gg-ink)]">
                    W skrócie
                  </h3>
                  <GGMeta className="mt-1">Zasady na jednej kartce</GGMeta>
                </div>
              </div>

              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {[
                  { icon: ggIcon('fun', 'dice'), text: `${ROUNDS_PER_GAME} rund w jednej grze, każda w innym miejscu szkoły.` },
                  { icon: ggIcon('fun', 'target'), text: `Do ${MAX_ROUND_SCORE} punktów za rundę, czyli maksymalnie ${nf(MAX_GAME_SCORE)} za grę.` },
                  { icon: ggIcon('nature', 'map-pin'), text: 'Piętra P1–P5 w budynku głównym oraz hala WF.' },
                  { icon: ggIcon('nature', 'globe'), text: 'Pełna panorama 360° — obracasz, przybliżasz, szukasz.' },
                  { icon: ggIcon('emoji', 'fist-bump'), text: 'Solo w swoim tempie albo Versus do 10 osób na żywo.' },
                  { icon: ggIcon('object', 'wallet'), text: 'Za darmo, w przeglądarce, bez instalowania aplikacji.' },
                ].map(({ icon, text }) => (
                  <li key={text} className="flex items-start gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={icon} alt="" aria-hidden draggable={false} className="w-8 flex-none" />
                    <span className="font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">{text}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-1 flex flex-wrap gap-2">
                <GGChip tone="lime">{panoramaLabel}</GGChip>
                <GGChip tone="cyan">{playerLabel}</GGChip>
              </div>
            </GGSurface>
          </div>
        </section>

        {/* ── 02 · JAK WYGLĄDA RUNDA ─────────────────────────────────────── */}
        <section id="jak-grac" className="scroll-mt-6">
          <GGSectionHeading index="02" title="Jak wygląda runda?" hint="Pięć kroków, od panoramy do punktów" />

          <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            <ol className="m-0 flex list-none flex-col gap-3.5 p-0">
              {STEPS.map(({ title, body, tone }, i) => (
                <li key={title}>
                  <GGSurface
                    variant="flat"
                    tilt={i % 2 === 0 ? 'l' : 'r'}
                    className="flex items-start gap-4 p-4"
                  >
                    <GGStepNumber n={i + 1} tone={tone} size={58} />
                    <div className="min-w-0">
                      <h3 className="m-0 font-display text-lg uppercase tracking-[1px] text-[var(--gg-ink)]">
                        {title}
                      </h3>
                      <p className="m-0 mt-1.5 font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">
                        {body}
                      </p>
                    </div>
                  </GGSurface>
                </li>
              ))}
            </ol>

            <div className="flex flex-col gap-4">
              <GGSurface tilt="r" className="overflow-hidden p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={GG_FLOOR_ART}
                  alt="Plan piętra szkoły, na którym gracz stawia pinezkę ze swoim strzałem"
                  draggable={false}
                  className="w-full rounded-[4px] border-[3px] border-[var(--gg-edge)] object-cover"
                />
                <div className="mt-3 flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ggArt('pinTarget')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    className="w-14 flex-none -rotate-6"
                  />
                  <p className="m-0 font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">
                    Tak wygląda plan, na którym zatwierdzasz strzał. Przełączasz piętro, klikasz punkt,
                    a gra liczy dystans do prawdziwej lokalizacji panoramy.
                  </p>
                </div>
              </GGSurface>

              <GGSurface variant="deep" tilt="l" className="flex items-center gap-4 p-4">
                <GGSticker art="blobCool" rotate={5} float={4} className="w-[92px] flex-none" />
                <div>
                  <p className="m-0 font-ui text-sm font-bold text-white">Punktacja bez ściemy</p>
                  <p className="m-0 mt-1.5 font-ui text-[13px] leading-relaxed text-[#B7A8C9]">
                    Złe piętro to <GGNum className="text-[var(--gg-pink)]">0</GGNum> punktów. Dobre piętro
                    i celna pinezka to nawet{' '}
                    <GGNum className="text-[var(--gg-yellow)]">{MAX_ROUND_SCORE}</GGNum> punktów, z
                    których 10% ląduje na Twoim koncie jako monety.
                  </p>
                </div>
              </GGSurface>
            </div>
          </div>
        </section>

        {/* ── 03 · TRYBY ─────────────────────────────────────────────────── */}
        <section>
          <GGSectionHeading index="03" title="Tryby gry" hint="Sam ze sobą albo przeciwko całej klasie" />

          <div className="grid gap-5 lg:grid-cols-2">
            {/* SOLO */}
            <article className="relative flex min-h-[320px] -rotate-[0.4deg] flex-col justify-end overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[#0d060f] shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)]">
              <span
                aria-hidden
                className="absolute inset-0 bg-cover bg-center"
                style={{ backgroundImage: `url('${ggArt('bgSolo')}')` }}
              />
              <GGScrim from="rgb(11 7 19 / 0.25)" to="rgb(11 7 19 / 0.92)" />
              <GGDotWash opacity={0.45} />
              <GGSticker art="blobIdle" rotate={4} float={4.2} className="absolute right-4 top-4 w-[120px]" />

              <div className="relative flex flex-col items-start gap-2.5 p-6">
                <h3
                  className="m-0 font-display text-4xl uppercase tracking-[2px] text-white"
                  style={{ textShadow: '3px 3px 0 var(--gg-pink-deep)' }}
                >
                  Solo
                </h3>
                <p className="m-0 font-ui text-sm leading-relaxed text-[#FFE9F4]" style={{ textShadow: '0 2px 0 rgb(0 0 0 / 0.4)' }}>
                  {ROUNDS_PER_GAME} rund we własnym tempie. Bez presji zegara innych graczy, za to z
                  pełną punktacją: wynik końcowy, monety, doświadczenie i postęp questów. Idealne, żeby
                  nauczyć się rozpoznawać piętra po samej klatce schodowej.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <GGChip tone="yellow">{ROUNDS_PER_GAME} rund</GGChip>
                  <GGChip tone="cream">monety i XP</GGChip>
                  <GGChip tone="cream">postęp questów</GGChip>
                </div>
              </div>
            </article>

            {/* VERSUS */}
            <article className="relative flex min-h-[320px] rotate-[0.4deg] flex-col justify-end overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[#140B20] shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)]">
              <span
                aria-hidden
                className="absolute inset-0 bg-cover bg-center"
                style={{ backgroundImage: `url('${ggArt('bgVersus')}')` }}
              />
              <GGScrim from="rgb(11 7 19 / 0.3)" to="rgb(11 7 19 / 0.92)" />
              <GGDotWash opacity={0.45} />
              <GGSticker art="vs" rotate={-8} float={4.4} delay={0.5} className="absolute right-4 top-4 w-[124px]" />

              <div className="relative flex flex-col items-start gap-2.5 p-6">
                <h3
                  className="m-0 font-display text-4xl uppercase tracking-[2px] text-white"
                  style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
                >
                  Versus
                </h3>
                <p className="m-0 font-ui text-sm leading-relaxed text-[#F1E7FF]" style={{ textShadow: '0 2px 0 rgb(0 0 0 / 0.4)' }}>
                  Do 10 osób w jednym pokoju, wszyscy zgadują tę samą panoramę na żywo. Host ustala
                  liczbę rund, czas i modyfikatory, a trudniejsze ustawienia podbijają nagrodę w gemach.
                  Dołączasz z listy publicznych pokoi albo kodem od znajomego.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <GGChip tone="cyan">Bez zoomu</GGChip>
                  <GGChip tone="purple">Bez ruchu</GGChip>
                  <GGChip tone="pink">Hardcore</GGChip>
                  <GGChip tone="cream">Klasyk · Utrata HP · Najlepszy wynik</GGChip>
                </div>
              </div>
            </article>
          </div>

          <GGSurface tilt="l" interactive as={Link} href="/guest-game" className="mt-5 flex flex-wrap items-center gap-5 p-5 no-underline">
            <GGSticker art="blobCelebrate" rotate={-5} float={4} className="w-[96px] flex-none" />
            <div className="min-w-[240px] flex-1">
              <h3 className="m-0 font-display text-xl uppercase tracking-[1px] text-[var(--gg-ink)]">
                Gra gościa — zero rejestracji
              </h3>
              <p className="m-0 mt-1.5 font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">
                Pełna, {ROUNDS_PER_GAME}-rundowa gra solo bez zakładania konta. Wyniku i nagród nie
                zapisujemy — to wersja na spróbowanie, zanim zdecydujesz, czy chcesz zbierać poziomy.
              </p>
            </div>
            <GGChip tone="yellow" tilt className="flex-none px-4 py-2 text-[11px]">
              Zagraj teraz →
            </GGChip>
          </GGSurface>
        </section>

        {/* ── 04 · NAGRODY ───────────────────────────────────────────────── */}
        <section>
          <GGSectionHeading index="04" title="Co zdobywasz i co odblokowujesz" />

          <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-5">
            {REWARDS.map(({ icon, title, body, tone, tilt }) => (
              <GGSurface key={title} className={`flex flex-col items-start gap-3 p-5 ${tilt}`}>
                <span
                  className="flex h-[86px] w-[86px] -rotate-2 items-center justify-center rounded-[4px] border-[3px] border-[var(--gg-edge)] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]"
                  style={{ background: tone }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={icon} alt="" aria-hidden draggable={false} className="w-14" />
                </span>
                <h3 className="m-0 font-display text-lg uppercase tracking-[1px] text-[var(--gg-ink)]">
                  {title}
                </h3>
                <p className="m-0 font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">{body}</p>
              </GGSurface>
            ))}
          </div>
        </section>

        {/* ── 05 · ZAJRZYJ BEZ KONTA ─────────────────────────────────────── */}
        <section>
          <GGSectionHeading index="05" title="Rozejrzyj się przed rejestracją" hint="Ranking i sklep są otwarte dla wszystkich" />

          <div className="grid gap-5 md:grid-cols-2">
            <GGSurface as={Link} href="/leaderboard" interactive tilt="l" className="flex flex-col items-start gap-3 p-6 no-underline">
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ggIcon('fun', 'trophy')} alt="" aria-hidden draggable={false} className="w-20 flex-none -rotate-3" />
                <h3 className="m-0 font-display text-2xl uppercase tracking-[1px] text-[var(--gg-ink)]">
                  Ranking
                </h3>
              </div>
              <p className="m-0 font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">
                Zobacz, kto zna Górkę najlepiej: poziomy, łączne wyniki i liczba rozegranych gier
                najlepszych graczy. Ranking jest publiczny — możesz sprawdzić stawkę, zanim w ogóle
                założysz konto.
              </p>
              <GGChip tone="yellow" tilt className="mt-1">Sprawdź ranking →</GGChip>
            </GGSurface>

            <GGSurface as={Link} href="/shop" interactive tilt="r" className="flex flex-col items-start gap-3 p-6 no-underline">
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ggIcon('object', 'shopping-cart')} alt="" aria-hidden draggable={false} className="w-20 flex-none rotate-3" />
                <h3 className="m-0 font-display text-2xl uppercase tracking-[1px] text-[var(--gg-ink)]">
                  Sklep
                </h3>
              </div>
              <p className="m-0 font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">
                Ramki awatara, motywy profilu, tytuły, czcionki i boostery — wszystko za walutę zdobytą
                w grze. Asortyment obejrzysz od razu, bez logowania, żeby wiedzieć, na co warto zbierać
                monety.
              </p>
              <GGChip tone="cyan" tilt className="mt-1">Zobacz asortyment →</GGChip>
            </GGSurface>
          </div>
        </section>

        {/* ── 06 · FAQ ───────────────────────────────────────────────────── */}
        <section>
          <GGSectionHeading index="06" title="Zanim zapytasz" />

          <div className="flex flex-col gap-3.5">
            {FAQ.map(({ q, a }, i) => (
              <GGSurface key={q} variant="flat" tilt={i % 2 === 0 ? 'r' : 'l'} className="flex gap-4 p-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ggIcon('ui', 'bubble-dots')}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="mt-0.5 w-10 flex-none self-start"
                />
                <div className="min-w-0">
                  <h3 className="m-0 font-ui text-[15px] font-bold text-[var(--gg-ink)]">{q}</h3>
                  <p className="m-0 mt-1.5 font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">{a}</p>
                </div>
              </GGSurface>
            ))}
          </div>
        </section>

        {/* ── FINAL CTA ──────────────────────────────────────────────────── */}
        <section>
          <GGSurface variant="deep" tilt="r" className="relative overflow-hidden px-6 py-9 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ggArt('splotchMagenta')}
              alt=""
              aria-hidden
              draggable={false}
              className="pointer-events-none absolute -left-[8%] -top-[40%] w-[58%] opacity-50"
            />
            <GGSticker art="blobMoney" rotate={-8} float={4.4} className="absolute -right-2 bottom-2 hidden w-[130px] sm:block" />

            <div className="relative mx-auto flex max-w-[640px] flex-col items-center gap-4">
              <GGHeading level={2} className="m-0 text-white">
                Gotowy na pierwszą rundę?
              </GGHeading>
              <p className="m-0 font-ui text-[15px] leading-relaxed text-[#E7DBFF]">
                Odpal grę gościa i sprawdź, ile pięter rozpoznasz z pamięci. Jeśli złapiesz bakcyla,
                załóż konto — od tego momentu każdy punkt zamienia się w monety, poziomy i miejsce
                w rankingu.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <GGButton as={Link} href="/guest-game" size="lg">
                  Graj jako gość
                </GGButton>
                <GGButton as={Link} href="/register" variant="spray" size="lg">
                  Załóż konto
                </GGButton>
              </div>
              <GGMeta className="text-[#B7A8C9]">
                Bez opłat · bez instalacji · działa na telefonie i komputerze
              </GGMeta>
            </div>
          </GGSurface>
        </section>
      </main>

      <Footer />
    </div>
  )
}
