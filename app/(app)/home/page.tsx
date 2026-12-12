import { sitePageMetadata } from '@/components/site/metadata'
import Link from 'next/link'
import Form from 'next/form'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import PatchNotesModal from '@/components/PatchNotesModal'
import { LinkGorkaApiBanner } from '@/features/auth/LinkGorkaApiBanner'
import { isGorkaApiConfigured } from '@/lib/gorkaapi/config'
import { GGDotWash, GGMarquee, GGScrim, GGSticker } from '@/components/gg'
import { ggArt, ggIcon, ggPanoStrip, ggSvg, GG_FLOOR_ART } from '@/lib/ggAssets'
import { utcDayKey, nextUtcMidnight } from '@/lib/dayUtils'
import { DAILY_COUNT, getDailyExpiresAt } from '@/lib/questWindows'
import { displayStreak } from '@/lib/streak'
import { SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import { currentSeasonSafe } from '@/lib/season'
import { cn } from '@/lib/utils'
import ModeTile from './_components/ModeTile'
import TodayRail, { type PuzzleState, type TodayData } from './_components/TodayRail'

/* eslint-disable @next/next/no-img-element -- icon art at fixed sizes */

export const metadata = sitePageMetadata({
  title: 'Menu',
  description: 'Menu główne GórkaGuesser: solo, versus, puzzle dnia, eksploracja szkoły i wszystko, co resetuje się dziś.',
  path: '/home',
})

/* Phone: two columns (Solo across both). Desktop: six, Solo 4x2. */
const SIZES_HERO = '(min-width: 1024px) 560px, (min-width: 640px) 90vw, 100vw'
const SIZES_TILE = '(min-width: 1024px) 280px, 50vw'

/**
 * The main menu. A full-screen game menu, not a dashboard: a dark stage with
 * the modes as tilted tiles of school art, a marquee, and the "Dziś" strip.
 *
 * Public: proxy.ts lets a guest in. With no session this makes no database
 * call at all; the account-only modes (Versus, Puzzle dnia, Szybki mecz) show
 * a padlock and "Zaloguj szkolnym kontem", Solo becomes the guest game and
 * Eksploruj stays open.
 *
 * Signed in it costs one user read and then three reads in parallel (rank,
 * today's puzzle with the player's attempt, today's quests), which fits the
 * connection pool of three.
 */
export default async function HomePage() {
  const session = await auth()
  const userId = session?.user?.id ? parseInt(session.user.id) : null

  const now = new Date()
  const rotationAt = nextUtcMidnight(now).getTime()
  // The marquee names the live season, from the Season table.
  const seasonText = (await currentSeasonSafe())?.label ?? 'Sezon'

  const user = userId
    ? await prisma.user.findUnique({
        where: { id: userId },
        select: {
          username: true,
          displayName: true,
          level: true,
          lastDailyClaimedAt: true,
          dailyStreak: true,
          streakLastDay: true,
          streakBest: true,
          isAdmin: true,
          isModerator: true,
          // For the "Połącz z GorkaAPI" banner: a join on the same read, so
          // the banner never has to ask the API itself.
          gorkaApiLink: { select: { id: true } },
        },
      })
    : null

  let rank: number | null = null
  let today: TodayData | null = null

  if (user && userId) {
    const [ahead, puzzle, quests] = await Promise.all([
      prisma.user.count({ where: { level: { gt: user.level } } }),
      prisma.dailyPuzzle.findUnique({
        where: { date: utcDayKey(now) },
        select: {
          generatedAt: true,
          mode: true,
          attempts: { where: { userId }, select: { solved: true, settledAt: true }, take: 1 },
          _count: { select: { attempts: { where: { solved: true } } } },
        },
      }),
      prisma.userQuest.findMany({
        // Sunday's daily window ends at the same instant as the weekly one,
        // so the quest type is what tells them apart.
        where: { userId, expiresAt: getDailyExpiresAt(now), quest: { type: 'daily' } },
        select: { completed: true, claimedAt: true },
      }),
    ])
    rank = ahead + 1

    let puzzleState: PuzzleState = 'none'
    if (puzzle?.generatedAt && puzzle.mode === 'scatter') {
      const attempt = puzzle.attempts[0]
      if (!attempt) puzzleState = 'fresh'
      else if (attempt.solved) puzzleState = 'solved'
      else if (attempt.settledAt) puzzleState = 'played'
      else puzzleState = 'started'
    }

    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
    today = {
      puzzle: { state: puzzleState, solvers: puzzle?._count.attempts ?? 0 },
      quests: {
        total: quests.length,
        done: quests.filter((q) => q.completed).length,
        claimable: quests.filter((q) => q.completed && !q.claimedAt).length,
        expected: DAILY_COUNT,
      },
      chestReady: !user.lastDailyClaimedAt || user.lastDailyClaimedAt < todayStart,
      streak: displayStreak(user, now),
    }
  }

  const guest = !user
  const name = user ? (user.displayName || user.username) : null
  const puzzleBadge =
    today?.puzzle.state === 'fresh' || today?.puzzle.state === 'started' ? (
      <span className="inline-flex -rotate-3 items-center gap-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
        <span className="h-2 w-2 rounded-full bg-[var(--gg-pink)]" style={{ animation: 'ggpulse 1.6s infinite' }} />
        Nowe
      </span>
    ) : today?.puzzle.state === 'solved' ? (
      <span className="inline-flex rotate-2 items-center border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]">
        Ułożone
      </span>
    ) : null

  const shortcuts = [
    { href: '/leaderboard', icon: ggIcon('fun', 'trophy'), label: 'Ranking', show: true },
    { href: '/klasy', icon: ggIcon('object', 'backpack'), label: 'Klasy', show: !guest },
    { href: '/referrals', icon: ggIcon('emoji', 'peace-hand'), label: 'Zaproś znajomych', show: !guest },
    { href: '/submit-location', icon: ggIcon('fun', 'flag'), label: 'Dodaj lokację', show: !guest },
    { href: '/search', icon: ggSvg('magnifying-glass'), label: 'Szukaj graczy', show: true, lineArt: true },
    { href: '/changelog', icon: ggIcon('fun', 'rocket'), label: 'Nowości', show: true },
    { href: '/admin', icon: ggIcon('ui', 'gear'), label: 'Panel admina', show: !!user && (user.isAdmin || user.isModerator) },
  ].filter((s) => s.show)

  return (
    <div className="gg-menu flex flex-col">
      {!guest && <PatchNotesModal />}

      {/* ── STAGE: the dark wall the modes are stuck to ─────────────────── */}
      <section
        aria-labelledby="gg-menu-h"
        className="relative isolate overflow-hidden border-b-4 border-[var(--gg-edge)] bg-[#140b20]"
      >
        <span
          aria-hidden
          className="absolute inset-0 bg-cover bg-center opacity-70"
          style={{ backgroundImage: `url('${ggArt('bgB')}')` }}
        />
        <GGScrim from="rgb(20 11 32 / 0.35)" to="rgb(20 11 32 / 0.9)" />
        <GGDotWash opacity={0.35} />
        <GGSticker art="sparkleWhite" float={3.2} className="absolute right-[6%] top-3 z-[1] w-8 opacity-80 sm:w-10" />

        <div className="relative z-[2] mx-auto grid max-w-[1180px] gap-5 px-3 pb-5 pt-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8 lg:pb-8 lg:pt-7">
          <div className="flex min-w-0 flex-col gap-4">
            {/* Greeting */}
            <div className="flex items-end justify-between gap-3">
              <div className="flex min-w-0 flex-col items-start gap-1.5">
                <span className="inline-flex -rotate-2 items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1.5px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.35)]">
                  <span className="h-2 w-2 rounded-full bg-[#141118]" style={{ animation: 'ggpulse 1.6s infinite' }} />
                  {guest ? 'Grasz jako gość' : `Ranking #${rank}`}
                </span>
                <h1
                  id="gg-menu-h"
                  className="m-0 max-w-full truncate font-display text-[clamp(1.75rem,7.5vw,3rem)] uppercase leading-[1.05] tracking-[1px] text-white"
                  style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
                >
                  {guest ? (
                    <>
                      Witaj w <span className="text-[var(--gg-yellow)]">Górce</span>!
                    </>
                  ) : (
                    <>
                      Cześć, <span className="text-[var(--gg-yellow)]">{name}</span>!
                    </>
                  )}
                </h1>
                <p className="m-0 font-ui text-[13px] leading-snug text-[#E9DDFB] sm:text-[15px]">
                  {guest ? 'Zgadnij, gdzie w szkole zrobiono to zdjęcie. Bez konta, od razu.' : 'Wybierz tryb i zgaduj, gdzie w szkole zrobiono zdjęcie.'}
                </p>
              </div>
              <GGSticker
                art={guest ? 'blobLaughingSm' : 'blobCoolSm'}
                rotate={-6}
                float={4.2}
                className="w-[72px] flex-none sm:w-24"
              />
            </div>

            {/* Mode tiles */}
            <nav aria-label="Tryby gry" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6">
              <ModeTile
                href={guest ? '/guest-game' : '/game'}
                title="Solo"
                blurb={guest ? 'Graj jako gość · 5 rund' : '5 rund · XP i monety'}
                bg={ggArt('bgSolo')}
                accent="var(--gg-pink-deep)"
                tilt={-1.2}
                index={0}
                hero
                sizes={SIZES_HERO}
                className="col-span-2 min-h-[160px] sm:min-h-[220px] lg:col-span-4 lg:row-span-2 lg:min-h-[320px]"
                titleClassName="text-[40px] sm:text-[52px] lg:text-[64px]"
                art={
                  <img
                    src={ggIcon('nature', 'map-pin')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    width={80}
                    height={80}
                    className="gg-tile-art right-3 top-3 w-14 sm:w-[76px]"
                    style={{ animation: 'ggfloat 3.8s ease-in-out infinite' }}
                  />
                }
              />
              <ModeTile
                href="/versus"
                title="Versus"
                blurb="Na żywo · do 10 graczy"
                bg={ggArt('bgVersus')}
                accent="var(--gg-purple)"
                tilt={1.4}
                index={1}
                locked={guest}
                sizes={SIZES_TILE}
                className="min-h-[124px] lg:col-span-2 lg:min-h-[150px]"
                art={
                  <img
                    src={ggIcon('emoji', 'fist-bump')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    width={64}
                    height={64}
                    className="gg-tile-art right-2 top-2 w-11 rotate-[10deg] sm:w-14"
                  />
                }
              />
              <ModeTile
                href="/puzzle"
                title="Puzzle dnia"
                blurb="Ułóż i zgadnij · nowe co dobę"
                bg={ggPanoStrip(3)}
                accent="var(--gg-cyan)"
                tilt={-1.6}
                index={2}
                locked={guest}
                badge={puzzleBadge}
                sizes={SIZES_TILE}
                className="min-h-[124px] lg:col-span-2 lg:min-h-[150px]"
                titleClassName="text-[22px] sm:text-[28px]"
                art={
                  <img
                    src={ggIcon('fun', 'puzzle')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    width={64}
                    height={64}
                    className="gg-tile-art right-2 top-2 w-11 -rotate-[8deg] sm:w-14"
                  />
                }
              />
              <ModeTile
                href="/versus?quick=1"
                title="Szybki mecz"
                blurb="Jeden klik, losowy rywal"
                bg={ggPanoStrip(5)}
                accent="var(--gg-orange)"
                tilt={1}
                index={3}
                locked={guest}
                sizes={SIZES_TILE}
                className="min-h-[124px] lg:col-span-3 lg:min-h-[150px]"
                titleClassName="text-[22px] sm:text-[28px]"
                art={
                  <img
                    src={ggIcon('nature', 'lightning')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    width={142}
                    height={241}
                    /* A tall bolt (142x241): sized by height to match the
                       other stickers, so it stays clear of the title. */
                    className="gg-tile-art right-3 top-1.5 w-7 rotate-[12deg] sm:w-9"
                    style={{ animation: 'ggfloat 3.2s ease-in-out 0.4s infinite' }}
                  />
                }
              />
              <ModeTile
                href="/lern-map"
                title="Eksploruj"
                blurb="Mapa szkoły · znajdź salę"
                bg={GG_FLOOR_ART}
                accent="var(--gg-lime)"
                tilt={-0.8}
                index={4}
                sizes={SIZES_TILE}
                className="min-h-[124px] lg:col-span-3 lg:min-h-[150px]"
                art={
                  <img
                    src={ggIcon('nature', 'compass')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    width={64}
                    height={64}
                    className="gg-tile-art right-2 top-2 w-11 -rotate-[6deg] sm:w-14"
                  />
                }
              />
            </nav>
          </div>

          {/* Dziś: under the tiles on a phone (a sideways rail), beside them
              on a desktop (a column on a paper slab). Rendered once. */}
          <div className="min-w-0 lg:gg-surface lg:self-start lg:rotate-[0.6deg] lg:p-4">
            <TodayRail today={today} rotationAt={rotationAt} serverNow={now.getTime()} />
          </div>
        </div>
      </section>

      <GGMarquee speed={28}>
        <span className="px-3">
          {seasonText} ★ Karnet: {SEASON_TRACK_LENGTH} poziomów ★ Puzzle dnia co dobę ★ Sklep zmienia się o północy UTC ★ Versus na żywo ★ Zgadnij, gdzie w Górce zrobiono to zdjęcie ★{' '}
        </span>
      </GGMarquee>

      <div className="mx-auto w-full max-w-[1180px] px-3 pb-4 pt-5 sm:px-5">
        {/* "Połącz z GorkaAPI" for old password accounts. Under the marquee,
            not on the stage, so the modes stay the first thing on a phone.
            Renders nothing when the account is linked, GorkaAPI is off on
            this deploy, or "Nie teraz" was pressed this week. */}
        {user && (
          <LinkGorkaApiBanner
            linked={user.gorkaApiLink !== null}
            enabled={isGorkaApiConfigured()}
            returnTo="/home"
            className="mb-5"
          />
        )}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          {/* Room code: a plain GET form to /versus?join=CODE (next/form
              navigates client-side), so it needs no JavaScript of its own. */}
          {!guest && (
            <Form
              action="/versus"
              className="flex w-full max-w-md -rotate-[0.4deg] items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-2 shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]"
            >
              <img src={ggIcon('object', 'key')} alt="" aria-hidden draggable={false} className="ml-1 w-7 flex-none" />
              <label htmlFor="gg-room-code" className="sr-only">
                Kod pokoju versus
              </label>
              <input
                id="gg-room-code"
                name="join"
                required
                minLength={4}
                maxLength={6}
                pattern="[A-Za-z0-9]{4,6}"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="KOD POKOJU"
                className="min-h-11 min-w-0 flex-1 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3 font-mono text-[13px] font-bold uppercase tracking-[2px] text-[var(--gg-ink)] outline-none placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
              />
              <button
                type="submit"
                className="gg-press min-h-11 flex-none cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-4 font-display text-[14px] uppercase tracking-[1px] text-[#141118] shadow-[3px_3px_0_var(--gg-edge)]"
              >
                Dołącz
              </button>
            </Form>
          )}

          {/* Shortcuts: every other screen is also in the "Więcej" sheet. */}
          <nav aria-label="Skróty" className="flex flex-wrap gap-2.5">
            {shortcuts.map(({ href, icon, label, lineArt }, i) => (
              <Link
                key={href}
                href={href}
                className="inline-flex min-h-11 items-center gap-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 font-ui text-[13px] font-bold uppercase tracking-[0.5px] text-[var(--gg-ink)] no-underline shadow-[3px_3px_0_var(--gg-shadow)] transition-[translate] duration-150 hover:-translate-y-[3px]"
                style={{ rotate: `${i % 2 ? 0.7 : -0.7}deg` }}
              >
                <img src={icon} alt="" aria-hidden draggable={false} className={cn('w-6', lineArt && 'gg-inkart')} />
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </div>
  )
}
