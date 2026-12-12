import { redirect } from 'next/navigation'
import Link from 'next/link'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import Footer from '@/components/Footer'
import SiteHeader from '@/components/site/SiteHeader'
import { JsonLd } from '@/components/site/JsonLd'
import { sitePageMetadata } from '@/components/site/metadata'
import AdSlot from '@/components/ads/AdSlot'
import { ggArt, ggIcon, ggPanoStrip } from '@/lib/ggAssets'
import { MAX_ROUND_SCORE, ROUNDS_PER_GAME } from '@/lib/constants'
import { MAIN_FLOOR_RANGE, MAP_COVERAGE_CHIP, plural } from '@/lib/mapCoverage'
import { SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import { currentSeasonSafe } from '@/lib/season'
import { SITE_URL, absoluteUrl } from '@/lib/siteUrl'
import {
  GGChip,
  GGDotWash,
  GGHeading,
  GGMarquee,
  GGScrim,
  GGSectionHeading,
  GGStepNumber,
  GGSticker,
  GGSurface,
} from '@/components/gg'

/* eslint-disable @next/next/no-img-element -- design art and school photos
   from /public at fixed sizes; the optimiser adds a request each for nothing. */

/*
 * The front door. A guest lands here from a search result, a shared link or a
 * poster on the school wall, so the first screen is a game's title screen:
 * the logo over a real school panorama and one huge GRAJ. Everything below is
 * short and true, and every number in it is read from the code that enforces
 * it (lib/constants, lib/mapCoverage, lib/seasonPass) or from the database.
 *
 * A signed-in player never sees this page: they go straight to the menu.
 */

const DESCRIPTION =
  `Szkolna gra w zgadywanie miejsc z panoram 360°. Rozpoznaj korytarz, wybierz piętro, wbij pinezkę. ` +
  `${ROUNDS_PER_GAME} rund, do ${MAX_ROUND_SCORE} pkt za rundę, za darmo w przeglądarce.`

export const metadata = sitePageMetadata({
  title: 'GórkaGuesser: zgadnij, gdzie w szkole zrobiono zdjęcie',
  description: DESCRIPTION,
  path: '/',
  absoluteTitle: true,
})

/** One step of "Jak grać". Three, because a round has three decisions. */
const STEPS: { title: string; body: string; icon: string; tone: 'pink' | 'yellow' | 'lime' }[] = [
  {
    title: 'Rozejrzyj się',
    body: 'Lądujesz w losowym miejscu szkoły, w panoramie 360°. Obracasz ją palcem albo myszą i szukasz detali: numer sali, gablota, widok z okna.',
    icon: ggIcon('nature', 'compass'),
    tone: 'pink',
  },
  {
    title: 'Piętro i pinezka',
    body: `Na planie szkoły wybierasz piętro (${MAIN_FLOOR_RANGE}) i wbijasz pinezkę tam, gdzie stał fotograf. Złe piętro to zero punktów, więc najpierw piętro.`,
    icon: ggIcon('nature', 'map-pin'),
    tone: 'yellow',
  },
  {
    title: 'Zgarnij punkty',
    body: `Im bliżej, tym więcej: do ${MAX_ROUND_SCORE} pkt za rundę, ${ROUNDS_PER_GAME} rund w grze. Z kontem punkty zamieniają się w monety i poziomy.`,
    icon: ggIcon('fun', 'trophy'),
    tone: 'lime',
  },
]

/** The ways in. Every tile is a real photo of the school. */
const MODES: { title: string; body: string; href: string; tag: string; photo: number; tilt: string }[] = [
  {
    title: 'Solo',
    body: `${ROUNDS_PER_GAME} rund w swoim tempie.`,
    href: '/guest-game',
    tag: 'Bez konta',
    photo: 1,
    tilt: '-rotate-[0.8deg]',
  },
  {
    title: 'Versus',
    body: 'Osiem trybów na żywo, od Pojedynku po Nagłą śmierć, z power-upami.',
    href: '/home',
    tag: 'Z kontem',
    photo: 3,
    tilt: 'rotate-[0.6deg]',
  },
  {
    title: 'Puzzle dnia',
    body: 'Codziennie nowa układanka z kadru szkoły.',
    href: '/home',
    tag: 'Z kontem',
    photo: 4,
    tilt: 'rotate-[0.7deg]',
  },
  {
    title: 'Plan szkoły',
    body: 'Spacer po szkole i trasa do każdej sali.',
    href: '/lern-map',
    tag: 'Bez konta',
    photo: 5,
    tilt: '-rotate-[0.5deg]',
  },
]

/** Pinned-up photos. The captions ask; they never claim where a photo is. */
const POLAROIDS: { photo: number; caption: string; tilt: string }[] = [
  { photo: 2, caption: 'gdzie to?', tilt: '-rotate-[4deg]' },
  { photo: 6, caption: 'które piętro?', tilt: 'rotate-[3deg]' },
  { photo: 1, caption: 'znasz ten korytarz?', tilt: '-rotate-[2deg]' },
  { photo: 3, caption: 'pinezka tutaj?', tilt: 'rotate-[4deg]' },
]

/**
 * The FAQ, as shown on the page. The FAQPage JSON-LD is built from this same
 * array, so the structured data can never say something the page does not.
 */
const FAQ: { q: string; a: string }[] = [
  {
    q: 'Czy muszę mieć konto?',
    a: `Nie. Solo zagrasz od razu jako gość: pełne ${ROUNDS_PER_GAME} rund, bez rejestracji. Konto zapisuje wynik, monety, poziom i miejsce w rankingu, a do tego otwiera Versus i puzzle dnia.`,
  },
  {
    q: 'Jak założyć konto?',
    a: 'Wybierz „Zaloguj szkolnym kontem” i potwierdź logowanie w GorkaAPI. Nowe konta powstają tylko w ten sposób. Starsze konta z hasłem działają jak dotąd.',
  },
  {
    q: 'Jak zagrać ze znajomymi?',
    a: 'W Versus jest osiem trybów: Klasyk, Utrata HP, Najlepszy wynik, Pojedynek, Blitz, Klasa na klasę, Razem na Węglarza i Nagła śmierć. Za mocne rundy wpadają power-upy, a znajomego online wyzwiesz na pojedynek jednym kliknięciem.',
  },
  {
    q: 'Czy gra jest darmowa?',
    a: 'Tak. Grę utrzymują reklamy: zawsze niespersonalizowane i nigdy w trakcie rundy. Monety zdobywasz grając, a w sklepie są tylko kosmetyki i boostery, nic, co pomaga zgadywać.',
  },
  {
    q: 'Skąd są zdjęcia?',
    a: 'To prawdziwe panoramy 360° zrobione w szkole. Część robimy sami, część zgłaszają gracze. Każde zgłoszenie sprawdza moderacja, zanim trafi do gry.',
  },
  {
    q: 'Na czym to działa?',
    a: 'Na telefonie, tablecie i komputerze, w zwykłej przeglądarce. Nic nie pobierasz i nic nie instalujesz.',
  },
]

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: 'GórkaGuesser',
      url: SITE_URL,
      inLanguage: 'pl-PL',
      description: DESCRIPTION,
    },
    {
      '@type': 'VideoGame',
      '@id': `${SITE_URL}/#game`,
      name: 'GórkaGuesser',
      url: SITE_URL,
      description: DESCRIPTION,
      image: absoluteUrl('/opengraph/gg-og.jpg'),
      inLanguage: 'pl-PL',
      genre: ['Gra w zgadywanie miejsc', 'Gra przeglądarkowa'],
      gamePlatform: ['Przeglądarka internetowa'],
      applicationCategory: 'GameApplication',
      operatingSystem: 'Dowolny system z przeglądarką',
      playMode: ['https://schema.org/SinglePlayer', 'https://schema.org/MultiPlayer'],
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'PLN' },
      isPartOf: { '@id': `${SITE_URL}/#website` },
    },
    {
      '@type': 'FAQPage',
      '@id': `${SITE_URL}/#faq`,
      mainEntity: FAQ.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    },
  ],
}

const LINK_SMALL =
  'inline-flex min-h-11 items-center gap-2 px-2 font-mono text-[13px] font-bold uppercase tracking-[1px] text-[#FBEFFF] underline decoration-2 underline-offset-4 hover:text-[var(--gg-yellow)]'

/** "Read more" under a section: the way into the full guide pages. */
const MORE_LINK =
  'mt-3 inline-flex min-h-11 items-center gap-2 font-mono text-[13px] font-bold uppercase tracking-[1px] text-[var(--gg-link)] underline decoration-dashed decoration-2 underline-offset-4 hover:text-[var(--gg-pink)]'

export default async function LandingPage() {
  const session = await auth()
  if (session) redirect('/home')

  // One real number for the hero. The page must survive a database hiccup,
  // so on error the chip just names the season.
  const [panoramaCount, season] = await Promise.all([
    prisma.panorama.count({ where: { isActive: true } }).catch(() => null),
    currentSeasonSafe(),
  ])
  // "Sezon „Plan lekcji”", from the Season table; plain "Sezon" if it is unreachable.
  const seasonText = season?.label ?? 'Sezon'
  const panoramaChip =
    panoramaCount && panoramaCount > 0
      ? `${panoramaCount.toLocaleString('pl-PL')} ${plural(panoramaCount, 'panorama', 'panoramy', 'panoram')} w grze`
      : null

  return (
    <>
      <SiteHeader />

      <main id="tresc" tabIndex={-1} className="relative flex flex-1 flex-col outline-none">
        <JsonLd data={JSON_LD} />

        {/* ── TITLE SCREEN ──────────────────────────────────────────────── */}
        <section className="gg-land-hero" aria-labelledby="gg-land-title">
          <span aria-hidden className="gg-land-pan" style={{ backgroundImage: `url('${ggPanoStrip(2)}')` }} />
          <GGScrim from="rgb(11 7 19 / 0.55)" to="rgb(11 7 19 / 0.9)" />
          <GGDotWash />

          <GGSticker art="balloon" rotate={8} float={4} className="absolute right-[4%] top-[5%] w-16 sm:w-24 lg:w-32" />
          <GGSticker art="star" rotate={-12} float={3.4} delay={0.3} className="absolute left-[4%] top-[38%] w-12 sm:w-20" />
          <GGSticker art="butterfly" rotate={10} float={4.6} delay={0.6} className="absolute bottom-[22%] right-[6%] hidden w-24 md:block" />
          <GGSticker art="cd" float={5} delay={0.2} className="absolute bottom-[18%] left-[6%] hidden w-28 lg:block" />

          <div className="relative mx-auto flex w-full max-w-[720px] flex-1 flex-col items-center justify-center gap-4 px-5 py-6 text-center">
            <GGChip tone="lime" tilt className="text-[11px] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.35)]">
              {seasonText}
              {panoramaChip && <span aria-hidden>·</span>}
              {panoramaChip}
            </GGChip>

            <h1 id="gg-land-title" className="m-0 flex flex-col items-center">
              <span className="gg-land-logo -rotate-2">
                <img src={ggArt('logo')} alt="" width={2000} height={2000} draggable={false} fetchPriority="high" />
              </span>
              <span className="sr-only">GórkaGuesser: zgadnij, gdzie w szkole zrobiono zdjęcie</span>
            </h1>

            <p
              className="m-0 max-w-[440px] font-ui text-[17px] font-bold leading-snug text-[#FBEFFF] sm:text-[19px]"
              style={{ textShadow: '0 2px 0 rgb(0 0 0 / 0.5)' }}
            >
              Panorama 360° z naszej szkoły. Zgadnij piętro, wbij pinezkę, zgarnij punkty.
            </p>

            <Link href="/home" className="gg-land-play mt-1">
              <img src={ggIcon('ui', 'play')} alt="" aria-hidden width={34} height={34} draggable={false} />
              <span>Graj</span>
            </Link>

            <div className="flex flex-wrap items-center justify-center gap-x-3">
              <Link href="/login" className={LINK_SMALL}>
                Zaloguj szkolnym kontem
              </Link>
              <Link href="/guest-game" className={LINK_SMALL}>
                Gra bez konta
              </Link>
            </div>
          </div>

          <GGMarquee className="relative border-b-0">
            Zgadnij, gdzie to ✶ Panoramy 360° ✶ {MAP_COVERAGE_CHIP} ✶ {ROUNDS_PER_GAME} rund ✶ {seasonText} ✶&nbsp;
          </GGMarquee>
        </section>

        <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-14 px-4 pb-20 pt-12 sm:px-[clamp(1rem,4vw,2.5rem)]">

          {/* ── HOW TO PLAY ─────────────────────────────────────────────── */}
          <section id="jak-grac" className="scroll-mt-24">
            <GGSectionHeading index="01" title="Jak grać" />

            <ol className="m-0 grid list-none gap-4 p-0 md:grid-cols-3">
              {STEPS.map((step, i) => (
                <li key={step.title}>
                  <GGSurface variant="flat" tilt={i % 2 === 0 ? 'l' : 'r'} className="flex h-full flex-col gap-3 p-4">
                    <div className="flex items-center gap-3">
                      <GGStepNumber n={i + 1} tone={step.tone} size={48} />
                      <h3 className="m-0 flex-1 font-display text-xl uppercase tracking-[1px] text-[var(--gg-ink)]">
                        {step.title}
                      </h3>
                      <img src={step.icon} alt="" aria-hidden width={40} height={40} draggable={false} className="w-10 flex-none" />
                    </div>
                    <p className="m-0 font-ui text-[15px] leading-relaxed text-[var(--gg-muted)]">{step.body}</p>
                  </GGSurface>
                </li>
              ))}
            </ol>

            <div className="mt-4 flex flex-wrap gap-2">
              <GGChip tone="cream" className="text-[11px]">{MAP_COVERAGE_CHIP}</GGChip>
              <GGChip tone="cream" className="text-[11px]">{ROUNDS_PER_GAME} rund w grze</GGChip>
              <GGChip tone="cream" className="text-[11px]">do {MAX_ROUND_SCORE} pkt za rundę</GGChip>
            </div>
            <Link href="/jak-grac" className={MORE_LINK}>
              Cały poradnik: punkty, plan szkoły i klawisze →
            </Link>
          </section>

          {/* ── PHOTOS ──────────────────────────────────────────────────── */}
          <section>
            <GGSectionHeading index="02" title="Prawdziwe zdjęcia" />
            <p className="m-0 mb-6 max-w-[560px] font-ui text-[15px] leading-relaxed text-[var(--gg-muted)]">
              Żadnej grafiki z internetu. Każda runda to panorama zrobiona w szkole, w miejscach, obok których
              przechodzisz codziennie.
            </p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-4 sm:gap-6">
              {POLAROIDS.map(({ photo, caption, tilt }) => (
                <figure key={caption} className={`gg-polaroid m-0 ${tilt}`}>
                  <img
                    src={ggPanoStrip(photo)}
                    alt="Kadr z panoramy szkoły"
                    width={2400}
                    height={1200}
                    loading="lazy"
                    draggable={false}
                  />
                  <figcaption>{caption}</figcaption>
                </figure>
              ))}
            </div>
          </section>

          {/* ── MODES ───────────────────────────────────────────────────── */}
          <section>
            <GGSectionHeading index="03" title="Tryby gry" />
            <ul className="m-0 grid list-none grid-cols-2 gap-4 p-0 lg:grid-cols-4">
              {MODES.map((mode) => (
                <li key={mode.title}>
                  <Link href={mode.href} className={`gg-land-tile ${mode.tilt}`}>
                    <img src={ggPanoStrip(mode.photo)} alt="" aria-hidden width={2400} height={1200} loading="lazy" draggable={false} />
                    {/* Every direct child of the tile is lifted over the photo
                        by site.css, so the tag sits in this block, not on top. */}
                    <span className="flex flex-col items-start gap-1.5 p-3">
                      <GGChip tone={mode.tag === 'Bez konta' ? 'lime' : 'yellow'} className="text-[11px]">
                        {mode.tag}
                      </GGChip>
                      <span
                        className="font-display text-[22px] uppercase leading-none tracking-[1px] sm:text-[26px]"
                        style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
                      >
                        {mode.title}
                      </span>
                      <span className="font-ui text-[13px] leading-snug text-[#F1E7FF]">{mode.body}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/tryby" className={MORE_LINK}>
              Wszystkie tryby, power-upy i pojedynki →
            </Link>
          </section>

          {/* ── SEASON PASS + RANKING ───────────────────────────────────── */}
          <section className="grid gap-5 md:grid-cols-[1.3fr_1fr]">
            <GGSurface variant="deep" tilt="l" className="relative flex flex-col gap-3 overflow-hidden p-5 sm:p-6">
              <GGSticker art="blobMoney" rotate={-8} float={4.4} className="absolute -right-3 -top-2 w-24 sm:w-28" />
              <GGChip tone="yellow" tilt className="self-start text-[11px]">{seasonText}</GGChip>
              <GGHeading level={2} className="m-0 pr-20 text-white">
                Karnet: {SEASON_TRACK_LENGTH}{' '}
                {plural(SEASON_TRACK_LENGTH, 'poziom', 'poziomy', 'poziomów')}
              </GGHeading>
              <p className="m-0 font-ui text-[15px] leading-relaxed text-[#E7DBFF]">
                Z kontem każda gra daje doświadczenie, a każdy poziom karnetu ma nagrodę: monety, ramki
                awatara, motywy profilu, tytuły i więcej. Odbierasz je za granie.
              </p>
            </GGSurface>

            <GGSurface
              as={Link}
              href="/leaderboard"
              interactive
              tilt="r"
              className="flex flex-col gap-3 p-5 no-underline sm:p-6"
            >
              <div className="flex items-center gap-3">
                <img src={ggIcon('fun', 'trophy')} alt="" aria-hidden width={56} height={56} draggable={false} className="w-14 flex-none -rotate-3" />
                <span className="font-display text-2xl uppercase tracking-[1px] text-[var(--gg-ink)]">Ranking</span>
              </div>
              <p className="m-0 font-ui text-[15px] leading-relaxed text-[var(--gg-muted)]">
                Kto zna szkołę najlepiej? Ranking jest publiczny. Z kontem wpadasz na listę po pierwszej
                grze w sezonie.
              </p>
              <GGChip tone="yellow" tilt className="mt-auto self-start text-[11px]">Zobacz ranking</GGChip>
            </GGSurface>
          </section>

          {/* ── AD ──────────────────────────────────────────────────────────
              The page is a long explainer, so one unit sits between the
              content and the FAQ. Nothing unless NEXT_PUBLIC_ADSENSE_SLOT_LANDING
              is set; never in the server HTML. */}
          <AdSlot placement="landing" hasContent className="w-full" />

          {/* ── FAQ ─────────────────────────────────────────────────────── */}
          <section>
            <GGSectionHeading index="04" title="Pytania" />
            <div className="flex flex-col gap-3.5">
              {FAQ.map(({ q, a }) => (
                <details key={q} className="gg-faq">
                  <summary>
                    <img src={ggIcon('ui', 'bubble-dots')} alt="" aria-hidden width={28} height={28} draggable={false} className="w-7 flex-none" />
                    <span>{q}</span>
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
            <Link href="/faq" className={MORE_LINK}>
              Więcej pytań i odpowiedzi →
            </Link>
          </section>

          {/* ── LAST CALL ───────────────────────────────────────────────── */}
          <section className="flex flex-col items-center gap-4 py-4 text-center" aria-labelledby="gg-land-last">
            <GGHeading level={2} id="gg-land-last" className="m-0">
              Gotowy na pierwszą rundę?
            </GGHeading>
            <Link
              href="/home"
              className="inline-flex min-h-14 -rotate-1 items-center gap-3 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-8 font-display text-2xl uppercase tracking-[2px] text-white no-underline shadow-[0_0_0_3px_var(--gg-halo),6px_7px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
              style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
            >
              <img src={ggIcon('ui', 'play')} alt="" aria-hidden width={26} height={26} draggable={false} className="w-[26px] brightness-0 invert" />
              Graj
            </Link>
          </section>
        </div>
      </main>

      <Footer />
    </>
  )
}
