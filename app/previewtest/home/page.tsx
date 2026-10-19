import Link from 'next/link'
import { ggArt, ggAvatar, ggIcon, ggPanoStrip } from '@/lib/ggAssets'
import {
  GGButton,
  GGChip,
  GGDotWash,
  GGHeading,
  GGMeta,
  GGNum,
  GGScrim,
  GGSticker,
  GGSurface,
  GGXPRing,
} from '@/components/gg'
import { Art, ConceptHeading, GainBar, MockNote, Reward, TaskRow } from '../_ui'

/*
 * CONCEPT: "Dziś" replaces /home.
 *
 * Today the dashboard is stat tiles plus two mode cards, and the things that
 * bring a player back (quests, the daily chest, the puzzle) live on other
 * pages. Here the first screen IS the day: one checklist, one obvious next
 * step, and the battle pass and friends right under it.
 */

const WEEK = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd']
const WEEK_DONE = 5 // Mon..Fri done, Sat is today

export default function ConceptTodayPage() {
  return (
    <>
      {/* ── HERO: greeting, mascot with the ONE next step, streak dial ─── */}
      <header className="relative overflow-hidden border-b-4 border-[var(--gg-edge)] bg-[#140B20]">
        <span aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('${ggArt('bannerHome')}')` }} />
        <GGScrim from="rgb(11 7 19 / 0.45)" to="rgb(11 7 19 / 0.9)" />
        <GGDotWash />
        <GGSticker art="sparkleWhite" float={3} className="absolute left-[46%] top-[14%] w-[30px] opacity-80" />
        <GGSticker art="star" rotate={12} float={3.6} delay={0.6} className="absolute bottom-[12%] right-[28%] hidden w-14 opacity-90 lg:block" />

        <div className="relative mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-10 px-5 py-11 sm:px-[clamp(1.25rem,4vw,2.75rem)]">
          <div className="flex max-w-[620px] flex-col items-start gap-4">
            <GGChip tone="lime" tilt>
              <span className="h-2 w-2 rounded-full bg-[#141118]" style={{ animation: 'ggpulse 1.6s infinite' }} />
              Sobota · zostały 2 z 5
            </GGChip>
            <GGHeading level={1} className="m-0 text-white" style={{ textShadow: '4px 4px 0 var(--gg-purple)' }}>
              Cześć, <span className="text-[var(--gg-yellow)]">PIXEL</span>!
            </GGHeading>

            {/* Gorek speaks the next step instead of a random line. */}
            <div className="flex items-end gap-3">
              <GGSticker art="blobThinkingSm" rotate={-6} float={4.2} className="w-[86px] flex-none" />
              <div className="relative mb-4 -rotate-1 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-halo)] px-4 py-3 shadow-[4px_5px_0_rgb(0_0_0_/_0.4)]">
                <span className="block font-ui text-[15px] font-bold leading-snug text-[#141118]">
                  Ułóż dzisiejsze puzzle, a seria wskoczy na 7 dni. Za 7 dni masz złotą skrzynkę!
                </span>
                <span className="absolute -left-[11px] bottom-3 h-4 w-4 rotate-45 border-b-[3px] border-l-[3px] border-[var(--gg-edge)] bg-[var(--gg-halo)]" />
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              <GGButton as={Link} href="/previewtest/graj" size="lg">
                Co dalej: Puzzle dnia
              </GGButton>
              <GGButton as={Link} href="/previewtest/graj" variant="spray" size="lg">
                Wszystkie tryby
              </GGButton>
            </div>
          </div>

          {/* The streak is the dial now; level moves to the Karnet strip below. */}
          <div className="flex shrink-0 flex-col items-center gap-3">
            <GGXPRing level={6} percent={(6 / 7) * 100} label="DNI SERII" />
            <div className="flex gap-1">
              {WEEK.map((d, i) => (
                <span
                  key={d}
                  className={
                    'flex h-8 w-8 items-center justify-center border-2 border-[var(--gg-edge)] font-mono text-[9px] font-bold ' +
                    (i < WEEK_DONE
                      ? 'bg-[var(--gg-orange)] text-white'
                      : i === WEEK_DONE
                        ? 'animate-pulse bg-[var(--gg-yellow)] text-[#141118]'
                        : 'bg-[#241B33] text-[#9587AE]')
                  }
                >
                  {d}
                </span>
              ))}
            </div>
            <GGChip tone="cream" className="rotate-[1.5deg]">Dzień 7 = złota skrzynka</GGChip>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1180px] flex-col gap-12 px-4 pb-24 pt-9 sm:px-[clamp(1rem,4vw,2.5rem)]">

        {/* ── 01 PLAN DNIA ───────────────────────────────────────────────── */}
        <section>
          <ConceptHeading index="01" title="Plan dnia" hint="reset za 7 h 12 min" action={<MockNote>przykładowe zadania</MockNote>} />
          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <div className="flex flex-col gap-3">
              <TaskRow
                icon={ggIcon('fun', 'treasure-chest')}
                title="Skrzynka dnia"
                sub="Odebrana · srebrna (seria 6)"
                done
              />
              <TaskRow
                icon={ggIcon('fun', 'dice')}
                title="Zagraj 3 gry solo"
                sub="Solo"
                progress={{ before: 66, label: '2 / 3' }}
                reward={<Reward icon={ggArt('xpOrb')} value="+150" tone="text-[var(--gg-pink)]" />}
                href="/previewtest/wynik"
              />
              <TaskRow
                icon={ggIcon('fun', 'puzzle')}
                title="Ułóż puzzle dnia"
                sub="Puzzle · utrzymuje serię"
                progress={{ before: 0, label: '0 / 1' }}
                reward={<Reward icon={ggArt('xpOrb')} value="+120" tone="text-[var(--gg-pink)]" />}
                href="/previewtest/graj"
              />
              <TaskRow
                icon={ggIcon('fun', 'chess-pawn')}
                title="Pokonaj bota z ELO 1200+"
                sub="Boty · Wąchała albo wyżej"
                progress={{ before: 0, label: '0 / 1' }}
                reward={<Reward icon={ggArt('gem')} value="+3" tone="text-[var(--gg-cyan)]" />}
                href="/previewtest/graj"
              />
              <TaskRow
                icon={ggIcon('nature', 'compass')}
                title="Znajdź salę 214 w Eksploruj"
                sub="Eksploruj · bonus"
                progress={{ before: 100, label: '1 / 1' }}
                reward={<Reward icon={ggArt('coin')} value="+60" tone="text-[var(--gg-yellow)]" />}
                done
                claimable
              />
            </div>

            {/* Doing the full day is worth more than the sum of its rows. */}
            <GGSurface tilt="r" className="flex flex-col gap-4 self-start p-5">
              <GGMeta>Bonus za cały dzień</GGMeta>
              <div className="flex items-center gap-4">
                <Art src={ggIcon('fun', 'gift')} className="w-16 -rotate-6" />
                <div>
                  <GGNum className="block text-3xl text-[var(--gg-ink)]">3 / 5</GGNum>
                  <span className="font-ui text-sm text-[var(--gg-muted)]">zrób wszystko, skrzynka ×2</span>
                </div>
              </div>
              <GainBar before={60} after={60} />
              <div className="border-t-2 border-dashed border-[var(--gg-rule)] pt-3">
                <GGMeta>W tym tygodniu</GGMeta>
                <div className="mt-2 flex items-center justify-between font-ui text-sm text-[var(--gg-ink)]">
                  <span>Zadania tygodniowe</span>
                  <GGNum>4 / 7</GGNum>
                </div>
                <GainBar before={57} after={57} height={10} className="mt-1.5" />
              </div>
            </GGSurface>
          </div>
        </section>

        {/* ── 02 KARNET STRIP ────────────────────────────────────────────── */}
        <section>
          <ConceptHeading index="02" title="Karnet" hint="sezon lato" action={<Link href="/previewtest/karnet" className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-link)]">Cały karnet →</Link>} />
          <GGSurface tilt="l" className="grid items-center gap-6 p-5 md:grid-cols-[auto_1fr_auto]">
            <div className="flex items-center gap-4">
              <span className="flex h-16 w-16 -rotate-3 items-center justify-center rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-purple)] shadow-[3px_4px_0_var(--gg-shadow)]">
                <GGNum className="text-3xl text-white">23</GGNum>
              </span>
              <div>
                <GGMeta>Poziom</GGMeta>
                <span className="font-ui text-[15px] font-bold text-[var(--gg-ink)]">640 / 1 000 XP</span>
              </div>
            </div>
            <div>
              <GainBar before={64} after={64} height={20} />
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-ui text-[13px] text-[var(--gg-muted)]">
                <span>Puzzle dnia <b className="text-[var(--gg-ink)]">+120</b></span>
                <span>2 zadania <b className="text-[var(--gg-ink)]">+270</b></span>
                <span>= <b className="text-[var(--gg-tealtxt)]">awans dziś</b></span>
              </div>
            </div>
            <div className="flex items-center gap-3 border-l-0 border-dashed border-[var(--gg-rule)] md:border-l-2 md:pl-5">
              <Art src={ggArt('frameGold')} className="w-16" />
              <div>
                <GGMeta>Na poziomie 25</GGMeta>
                <span className="block font-ui text-[15px] font-bold text-[var(--gg-ink)]">Ramka Solar</span>
                <span className="font-mono text-[10px] text-[var(--gg-meta)]">jeszcze 1 360 XP</span>
              </div>
            </div>
          </GGSurface>
        </section>

        {/* ── 03 NA GÓRCE TERAZ: the social layer ────────────────────────── */}
        <section>
          <ConceptHeading index="03" title="Na Górce teraz" hint="znajomi i ranking" />
          <div className="grid gap-5 md:grid-cols-3">
            <GGSurface tilt="l" className="flex flex-col gap-3 p-5">
              <GGMeta>Versus na żywo</GGMeta>
              <div className="flex -space-x-3">
                {[1, 3, 4, 5].map((n) => (
                  <Art key={n} src={ggAvatar(n)} className="h-11 w-11 rounded-full border-[3px] border-[var(--gg-edge)] object-cover" />
                ))}
              </div>
              <span className="font-ui text-[15px] font-bold text-[var(--gg-ink)]">3 znajomych gra w pokoju KX7Q</span>
              <GGButton as={Link} href="/previewtest/graj" size="sm" className="self-start">Dołącz →</GGButton>
            </GGSurface>

            <GGSurface tilt="r" className="flex flex-col gap-3 p-5">
              <GGMeta>Ktoś cię wyprzedził</GGMeta>
              <div className="flex items-center gap-3">
                <Art src={ggAvatar(4)} className="h-11 w-11 rounded-full border-[3px] border-[var(--gg-edge)] object-cover" />
                <span className="font-ui text-[15px] text-[var(--gg-ink)]">
                  <b>kasia_7</b> ułożyła puzzle w <b>1:42</b>, twój rekord to 2:05
                </span>
              </div>
              <GGButton as={Link} href="/previewtest/graj" variant="spray" size="sm" className="self-start">Odbij rekord</GGButton>
            </GGSurface>

            <GGSurface tilt="l" className="flex flex-col gap-3 p-5">
              <GGMeta>Twój ranking w sezonie</GGMeta>
              <div className="flex items-end gap-3">
                <GGNum className="text-5xl text-[var(--gg-ink)]">#14</GGNum>
                <GGChip tone="lime" className="mb-1">▲ 3 dziś</GGChip>
              </div>
              <span className="font-ui text-sm text-[var(--gg-muted)]">Do #10 brakuje ci 2 100 pkt, czyli ok. jednej dobrej gry.</span>
            </GGSurface>
          </div>
        </section>

        {/* ── 04 PUZZLE TEASER ───────────────────────────────────────────── */}
        <Link
          href="/previewtest/graj"
          className="group relative flex min-h-[160px] items-end overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] no-underline shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)] -rotate-[0.3deg] transition-transform hover:-translate-y-1"
        >
          <span aria-hidden className="absolute inset-0 bg-cover bg-center blur-[2px]" style={{ backgroundImage: `url('${ggPanoStrip(3)}')` }} />
          <GGScrim />
          <div className="relative flex w-full flex-wrap items-end justify-between gap-4 p-6">
            <div>
              <GGChip tone="cyan" tilt>Puzzle dnia · #128</GGChip>
              <span className="mt-2 block font-display text-3xl uppercase tracking-[2px] text-white" style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}>
                Gdzie jest to zdjęcie?
              </span>
              <span className="font-ui text-sm text-[#FFE9F4]">412 osób już ułożyło · średni czas 2:31</span>
            </div>
            <GGChip tone="yellow" tilt className="text-xs">Ułóż →</GGChip>
          </div>
        </Link>
      </main>
    </>
  )
}
