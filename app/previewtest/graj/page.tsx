import Link from 'next/link'
import { cn } from '@/lib/utils'
import { GG_FLOOR_ART, ggArt, ggAvatar, ggBotAvatar, ggIcon, ggPanoStrip } from '@/lib/ggAssets'
import { GGChip, GGDotWash, GGHeading, GGMeta, GGNum, GGScrim, GGSticker, GGSurface } from '@/components/gg'
import { Art, ConceptHeading, MockNote } from '../_ui'

/*
 * CONCEPT: "Graj", one hub for every mode.
 *
 * Today Solo and Versus get cover cards, Puzzle and Eksploruj are two small
 * buttons in the hero, and bots hide inside Versus. Here all six are equal
 * tiles, and each one says which of TODAY's quests it moves, so choosing a
 * mode is also choosing a reward.
 */

interface Mode {
  href: string
  title: string
  blurb: string
  bg: string
  bgBlur?: boolean
  shadow: string
  quests: number
  xp: string
  flag?: { text: string; tone: 'yellow' | 'pink' | 'lime' | 'cyan' | 'purple' }
  extra?: React.ReactNode
  size: 'full' | 'half' | 'third'
}

const MODES: Mode[] = [
  {
    href: '/previewtest/home',
    title: 'Puzzle dnia',
    size: 'full',
    blurb: 'Jedno zdjęcie dziennie · na czas · 412 osób już ułożyło',
    bg: ggPanoStrip(3),
    bgBlur: true,
    shadow: 'var(--gg-cyan)',
    quests: 1,
    xp: '120 XP',
    flag: { text: 'Nie ułożone · seria!', tone: 'pink' },
    extra: <Art src={ggIcon('fun', 'puzzle')} className="absolute right-6 top-5 w-24 rotate-6" style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.35))' }} />,
  },
  {
    href: '/previewtest/wynik',
    title: 'Solo',
    blurb: '5 rund · twoje tempo',
    bg: ggArt('bgSolo'),
    shadow: 'var(--gg-pink-deep)',
    quests: 1,
    xp: '~300 XP',
    size: 'half',
    extra: <GGSticker art="blobIdle" className="absolute bottom-3 right-4 w-[100px]" />,
  },
  {
    href: '/previewtest/wynik',
    title: 'Versus',
    blurb: 'Pokoje do 10 graczy · na żywo',
    bg: ggArt('bgVersus'),
    shadow: 'var(--gg-purple)',
    quests: 0,
    xp: '~500 XP za wygraną',
    flag: { text: '3 znajomych gra', tone: 'lime' },
    size: 'half',
    extra: <GGSticker art="vs" rotate={-8} float={4.4} className="absolute right-3.5 top-3.5 w-[96px]" />,
  },
  {
    href: '/previewtest/wynik',
    title: 'Szybki mecz',
    size: 'third',
    blurb: '1 na 1 z kimś losowym · 3 rundy',
    bg: ggPanoStrip(5),
    bgBlur: true,
    shadow: 'var(--gg-orange)',
    quests: 0,
    xp: '~250 XP',
    flag: { text: '~20 s czekania', tone: 'cyan' },
  },
  {
    href: '/previewtest/wynik',
    title: 'Boty',
    size: 'third',
    blurb: 'Drabinka ELO · 10 nauczycieli',
    bg: ggPanoStrip(2),
    bgBlur: true,
    shadow: 'var(--gg-purple)',
    quests: 1,
    xp: '~200 XP',
    flag: { text: 'Następny: Wąchała', tone: 'yellow' },
    extra: (
      <Art
        src={ggBotAvatar('wachala')}
        className="absolute right-3 top-3 h-20 w-20 rotate-3 rounded-full border-[3px] border-[var(--gg-edge)] object-cover shadow-[3px_4px_0_rgb(0_0_0_/_0.4)]"
      />
    ),
  },
  {
    href: '/previewtest/home',
    title: 'Eksploruj',
    size: 'third',
    blurb: 'Chodź po szkole · ucz się mapy',
    bg: GG_FLOOR_ART,
    shadow: 'var(--gg-lime-ink)',
    quests: 0,
    xp: '~80 XP',
    flag: { text: 'Odbierz zadanie', tone: 'lime' },
    extra: <Art src={ggIcon('nature', 'compass')} className="absolute right-4 top-4 w-16 -rotate-6" style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.35))' }} />,
  },
]

function ModeTile({ m }: { m: Mode }) {
  return (
    <Link
      href={m.href}
      className={cn(
        'group relative flex flex-col justify-end overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[#0d060f] no-underline',
        'shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-1',
        m.size === 'full' && 'min-h-[230px] sm:col-span-2 lg:col-span-6',
        m.size === 'half' && 'min-h-[250px] sm:col-span-2 lg:col-span-3',
        m.size === 'third' && 'min-h-[220px] lg:col-span-2',
      )}
    >
      <span
        aria-hidden
        className={cn('absolute inset-0 bg-cover bg-center', m.bgBlur && 'scale-105 blur-[1.5px]')}
        style={{ backgroundImage: `url('${m.bg}')` }}
      />
      <GGScrim />
      <GGDotWash opacity={0.4} />
      {m.extra}
      <div className="relative flex flex-col items-start gap-2 p-5">
        {m.flag && <GGChip tone={m.flag.tone} tilt>{m.flag.text}</GGChip>}
        <span className="font-display text-[clamp(1.6rem,3vw,2.25rem)] uppercase leading-none tracking-[2px] text-white" style={{ textShadow: `3px 3px 0 ${m.shadow}` }}>
          {m.title}
        </span>
        <span className="font-ui text-sm text-[#FFE9F4]" style={{ textShadow: '0 2px 0 rgb(0 0 0 / 0.4)' }}>
          {m.blurb}
        </span>
        {/* Every mode says what it feeds. This row is the "connected" part. */}
        <span className="mt-1 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 border-2 border-[var(--gg-edge)] bg-[#241B33] px-2 py-0.5">
            <Art src={ggArt('xpOrb')} className="w-4" />
            <GGNum className="text-xs text-white">{m.xp}</GGNum>
          </span>
          {m.quests > 0 && (
            <span className="inline-flex items-center gap-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118]">
              <Art src={ggIcon('fun', 'target')} className="w-3.5" />
              {m.quests} {m.quests === 1 ? 'zadanie' : 'zadania'} dziś
            </span>
          )}
        </span>
      </div>
    </Link>
  )
}

const BOARD = [
  { pos: 12, name: 'olek.w', val: '41 820', av: 3 },
  { pos: 13, name: 'zuza', val: '40 990', av: 5 },
  { pos: 14, name: 'PIXEL', val: '39 400', av: 2, me: true },
  { pos: 15, name: 'bartek_k', val: '38 110', av: 6 },
]

export default function ConceptPlayPage() {
  return (
    <main className="mx-auto flex max-w-[1180px] flex-col gap-12 px-4 pb-24 pt-9 sm:px-[clamp(1rem,4vw,2.5rem)]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <GGHeading level={1} className="m-0">Graj</GGHeading>
          <span className="mt-2 block max-w-[560px] font-ui text-[16px] text-[var(--gg-muted)]">
            Każdy tryb daje XP do Karnetu, rusza zadania i liczy się do serii. Wybierz, w co masz ochotę.
          </span>
        </div>
        <MockNote>tryby i nagrody przykładowe</MockNote>
      </div>

      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
        {MODES.map((m) => (
          <ModeTile key={m.title} m={m} />
        ))}
      </section>

      {/* ── RANKING moves in here: one card per ladder instead of a tab. ── */}
      <section>
        <ConceptHeading index="01" title="Rankingi" hint="sezon, boty, puzzle w jednym miejscu" />
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr_1fr]">
          <GGSurface tilt="l" className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <GGMeta>Sezon · wynik łączny</GGMeta>
              <Link href="/leaderboard" className="font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-link)]">Pełny ranking →</Link>
            </div>
            <div className="flex flex-col gap-1.5">
              {BOARD.map((r) => (
                <div
                  key={r.pos}
                  className={cn(
                    'flex items-center gap-3 border-2 px-3 py-2',
                    r.me ? '-rotate-[0.5deg] border-[var(--gg-edge)] bg-[var(--gg-yellow)] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]' : 'border-transparent text-[var(--gg-ink)]',
                  )}
                >
                  <GGNum className="w-8 text-sm">#{r.pos}</GGNum>
                  <Art src={ggAvatar(r.av)} className="h-8 w-8 rounded-full border-2 border-[var(--gg-edge)] object-cover" />
                  <span className="flex-1 font-ui text-sm font-bold">{r.name}</span>
                  <GGNum className="text-sm">{r.val}</GGNum>
                </div>
              ))}
            </div>
          </GGSurface>

          <GGSurface tilt="r" className="flex flex-col gap-3 p-5">
            <GGMeta>Drabinka botów · ELO</GGMeta>
            <div className="flex items-center gap-3">
              <GGNum className="text-4xl text-[var(--gg-ink)]">1 184</GGNum>
              <GGChip tone="lime">▲ 22</GGChip>
            </div>
            <div className="flex items-center gap-3 border-t-2 border-dashed border-[var(--gg-rule)] pt-3">
              <Art src={ggBotAvatar('wachala')} className="h-12 w-12 rounded-full border-2 border-[var(--gg-edge)] object-cover" />
              <span className="font-ui text-sm text-[var(--gg-ink)]">
                Następny: <b>Wąchała</b> (1 210)<br />
                <span className="text-[var(--gg-muted)]">wygrana = zadanie dnia</span>
              </span>
            </div>
          </GGSurface>

          <GGSurface tilt="l" className="flex flex-col gap-3 p-5">
            <GGMeta>Puzzle · najlepsze czasy</GGMeta>
            <div className="flex items-center gap-3">
              <GGNum className="text-4xl text-[var(--gg-ink)]">2:05</GGNum>
              <span className="font-ui text-sm text-[var(--gg-muted)]">#38 z 412</span>
            </div>
            <div className="flex items-center gap-3 border-t-2 border-dashed border-[var(--gg-rule)] pt-3">
              <Art src={ggAvatar(4)} className="h-10 w-10 rounded-full border-2 border-[var(--gg-edge)] object-cover" />
              <span className="font-ui text-sm text-[var(--gg-ink)]">
                <b>kasia_7</b> 1:42, znajoma przed tobą
              </span>
            </div>
          </GGSurface>
        </div>
      </section>
    </main>
  )
}
