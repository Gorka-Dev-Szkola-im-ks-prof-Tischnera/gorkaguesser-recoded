import Link from 'next/link'
import { cn } from '@/lib/utils'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { GGCurrencyIcon, GGGrain, GGHeading, GGMeta, GGNum, GGVideoTexture } from '@/components/gg'
import { Art } from '../_ui'

/*
 * CONCEPT: Karnet as the season goal, not a second home page.
 *
 * Same banner and tier cards as the live /level-rewards page. What changes:
 * the quest list and daily chest move out to "Dziś", the banner says how
 * close the next reward is and how to get there today, and a "Skąd brać XP"
 * card turns every XP source into a door into its mode.
 */

type Kind = 'coins' | 'chest' | 'frame' | 'title' | 'theme' | 'gems' | 'boost'

const ICON: Record<Kind, string> = {
  coins: ggArt('coin'),
  gems: ggArt('gem'),
  chest: ggIcon('fun', 'treasure-chest'),
  frame: ggArt('frameGold'),
  title: ggIcon('fun', 'flag'),
  theme: ggIcon('fun', 'palette'),
  boost: ggIcon('nature', 'lightning'),
}

const TRACK: { lvl: number; kind: Kind; name: string }[] = [
  { lvl: 20, kind: 'coins', name: '+300 monet' },
  { lvl: 21, kind: 'title', name: 'Tytuł „Kartograf”' },
  { lvl: 22, kind: 'gems', name: '+10 gemów' },
  { lvl: 23, kind: 'boost', name: 'Boost XP 1 h' },
  { lvl: 24, kind: 'chest', name: 'Srebrna skrzynka' },
  { lvl: 25, kind: 'frame', name: 'Ramka Solar' },
  { lvl: 26, kind: 'coins', name: '+400 monet' },
  { lvl: 27, kind: 'theme', name: 'Motyw Nocna Górka' },
  { lvl: 28, kind: 'gems', name: '+15 gemów' },
  { lvl: 29, kind: 'chest', name: 'Złota skrzynka' },
  { lvl: 30, kind: 'title', name: 'Tytuł „Stary wyjadacz”' },
]
const LEVEL = 23

const SOURCES = [
  { icon: ggIcon('fun', 'target'), what: 'Zadanie dzienne', xp: '120-150', note: '3 dziennie · 1 zostało', href: '/previewtest/home', cta: 'Dziś' },
  { icon: ggIcon('fun', 'puzzle'), what: 'Puzzle dnia', xp: '120', note: 'jeszcze nie ułożone', href: '/previewtest/graj', cta: 'Ułóż' },
  { icon: ggIcon('emoji', 'fist-bump'), what: 'Wygrana w Versus', xp: '~500', note: 'więcej graczy = więcej XP', href: '/previewtest/graj', cta: 'Graj' },
  { icon: ggIcon('fun', 'dice'), what: 'Gra solo', xp: '~300', note: 'zależy od wyniku', href: '/previewtest/wynik', cta: 'Graj' },
  { icon: ggIcon('fun', 'chess-pawn'), what: 'Wygrana z botem', xp: '~200', note: 'trudniejszy bot = więcej', href: '/previewtest/graj', cta: 'Graj' },
  { icon: ggIcon('nature', 'fire'), what: 'Seria 7 dni', xp: '1 000', note: 'jutro! (6 / 7)', href: '/previewtest/home', cta: 'Seria' },
]

function TierCard({ lvl, kind, name }: { lvl: number; kind: Kind; name: string }) {
  const state = lvl < LEVEL ? 'claimed' : lvl === LEVEL ? 'claimable' : lvl === 25 || lvl === 30 ? 'goal' : 'locked'
  const base = 'relative flex w-[150px] min-h-[190px] flex-none flex-col items-center justify-center gap-[9px] rounded-[4px] px-2.5 py-3.5 text-center'
  return (
    <div
      className={cn(
        base,
        lvl % 2 ? 'rotate-[0.8deg]' : '-rotate-[0.8deg]',
        state === 'claimed' && 'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] text-[var(--gg-muted)] opacity-75 shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]',
        state === 'claimable' && 'gg-claimable border-[3px] border-[var(--gg-yellow)] bg-[var(--gg-card)] text-[var(--gg-ink)] outline-2 outline-offset-[5px] outline-dashed outline-[var(--gg-pink)]',
        state === 'goal' && 'border-[3px] border-[var(--gg-pink)] bg-[var(--gg-deep)] text-white shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]',
        state === 'locked' && 'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-muted)] opacity-80',
      )}
    >
      <span
        className={cn(
          'border-2 border-[var(--gg-edge)] px-2 py-0.5 font-num text-[11px] tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]',
          state === 'claimable' || state === 'goal' ? 'bg-[var(--gg-purple)] text-white' : 'bg-[var(--gg-card)] text-[var(--gg-muted)]',
        )}
      >
        Poziom {lvl}
      </span>
      <span className="flex h-[72px] items-center justify-center">
        <Art src={ICON[kind]} className={cn('h-[60px] w-[60px] object-contain', state === 'locked' && 'opacity-60 grayscale-[0.4]')} />
      </span>
      <span className="font-ui text-xs font-bold leading-[1.25]">{name}</span>
      {state === 'claimed' && (
        <span className="-rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-[7px] py-0.5 font-mono text-[8px] font-bold uppercase tracking-[1px] text-[#141118]">
          ✓ Odebrano
        </span>
      )}
      {state === 'claimable' && (
        <span className="inline-flex items-center border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3 py-[5px] font-display text-xs uppercase tracking-[1px] text-[#141118] shadow-[2px_3px_0_var(--gg-edge)]">
          Odbierz
        </span>
      )}
      {state === 'goal' && (
        <span className="border-2 border-dashed border-[var(--gg-pink)] px-[7px] py-0.5 font-mono text-[8px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)]">
          ★ Cel tygodnia
        </span>
      )}
      {state === 'locked' && (
        <span className="border-2 border-dashed border-[var(--gg-sketch)] px-[7px] py-0.5 font-mono text-[8px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
          Osiągnij poziom {lvl}
        </span>
      )}
    </div>
  )
}

export default function ConceptPassPage() {
  return (
    <div className="flex flex-col pb-16">
      {/* ── Season banner (live page's frame) ─────────────────────────── */}
      <div className="mx-auto w-full max-w-[1240px] px-4 pt-8">
        <div className="relative -rotate-[0.3deg] overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[#140B20] shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)]">
          <GGGrain colors={['#7B2FF2', '#B18FE0', '#FF3D9A']} back="#140B20" softness={0.85} intensity={0.55} grain={0.6} className="absolute inset-0" />
          <GGVideoTexture name="chrome" opacity={0.3} blend="screen" />
          <Art
            src={ggArt('blobMoney')}
            className="pointer-events-none absolute right-[4%] top-[10%] hidden w-[140px] sm:block"
            style={{ ['--r' as string]: '12deg', transform: 'rotate(12deg)', filter: 'drop-shadow(5px 7px 0 rgb(0 0 0 / 0.35))', animation: 'ggfloat 3.8s ease-in-out infinite' }}
          />

          <div className="relative flex flex-col items-start gap-6 p-7 md:flex-row md:items-center">
            <div className="min-w-0 flex-1">
              <span className="inline-block -rotate-2 border-2 border-[#141118] bg-[var(--gg-lime)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[2px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
                Sezon 2026/2027 · 100 poziomów · zostało 41 dni
              </span>
              <h1 className="mt-3 font-display text-[clamp(1.75rem,3.6vw,2.625rem)] uppercase leading-none tracking-[1px] text-white" style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}>
                Karnet
              </h1>
              <p className="mt-2 font-ui text-sm text-[#F1E7FF]">Każda gra, zadanie i dzień serii przesuwa cię do przodu.</p>

              <div className="mt-4 flex max-w-[460px] flex-col gap-1.5">
                <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">
                  <span>Poziom {LEVEL} · 640 / 1 000 XP</span>
                  <span>do 24: 360 XP</span>
                </div>
                <div className="relative h-5 overflow-hidden rounded-xl bg-black/45 shadow-[inset_2px_3px_5px_rgb(0_0_0_/_0.5)]">
                  <div
                    className="absolute inset-y-[3px] left-[3px] rounded-[9px] shadow-[inset_0_2px_3px_rgb(255_255_255_/_0.4)]"
                    style={{ width: 'calc(64% - 6px)', background: 'repeating-linear-gradient(45deg,#7B2FF2 0 12px,#FF3D9A 12px 24px)' }}
                  />
                </div>
                {/* New: the banner answers "how do I get there today". */}
                <div className="mt-1 flex flex-wrap gap-2">
                  {['Puzzle dnia +120', '1 zadanie +150', '1 gra solo ~300'].map((t) => (
                    <span key={t} className="border-2 border-[#141118] bg-[#241B33] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#F5EDFF]">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex w-full flex-none flex-col items-start gap-2.5 md:mr-[150px] md:w-auto md:items-center">
              <span className="-rotate-3 font-hand text-2xl text-[var(--gg-yellow)]" style={{ textShadow: '2px 2px 0 rgb(0 0 0 / 0.4)' }}>
                1 nagroda do odebrania ✦
              </span>
              <span className="inline-flex -rotate-1 items-center gap-2 rounded-[4px] border-[3px] border-[#141118] bg-[var(--gg-yellow)] px-[22px] py-2.5 font-display text-[15px] uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_3px_#F3ECDE,4px_5px_0_rgb(0_0_0_/_0.45)]">
                Odbierz Boost XP
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Track (live page's tier cards) ────────────────────────────── */}
      <div className="mx-auto w-full max-w-[1240px] px-4">
        <div className="mb-1 mt-8 flex items-center gap-3">
          <GGHeading level={2} className="m-0 text-2xl">Tor nagród</GGHeading>
          <GGMeta className="inline">Scrolluj w bok →</GGMeta>
          <span className="gg-rule min-w-10 flex-1" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-[1240px] overflow-x-auto px-4 pb-2">
        <div className="flex w-max items-stretch gap-3.5 px-2 py-5">
          {TRACK.map((t) => (
            <TierCard key={t.lvl} {...t} />
          ))}
        </div>
      </div>

      {/* ── Skąd brać XP ──────────────────────────────────────────────── */}
      <div className="mx-auto grid w-full max-w-[1240px] gap-6 px-4 pt-6 lg:grid-cols-[1fr_340px]">
        <div className="-rotate-[0.3deg] overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_2px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]">
          <div className="flex items-center justify-between border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-4 py-2.5">
            <span className="font-num text-[13px] tracking-[2px] text-white">SKĄD BRAĆ XP</span>
            <span className="font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#9587AE]">kliknij, żeby zagrać</span>
          </div>
          {SOURCES.map((s) => (
            <Link
              key={s.what}
              href={s.href}
              className="flex items-center gap-3.5 border-b-2 border-dashed border-[var(--gg-rule)] px-4 py-2.5 no-underline transition-colors last:border-b-0 hover:bg-[var(--gg-paper)]"
            >
              <Art src={s.icon} className="w-9 flex-none" />
              <span className="min-w-0 flex-1">
                <span className="block font-ui text-[14px] font-bold text-[var(--gg-ink)]">{s.what}</span>
                <span className="font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">{s.note}</span>
              </span>
              <span className="inline-flex flex-none items-center gap-1">
                <GGCurrencyIcon kind="xp" size={15} />
                <GGNum className="text-[15px] text-[#9B6BE0]">{s.xp}</GGNum>
              </span>
              <span className="hidden w-[74px] flex-none -rotate-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] py-1 text-center font-display text-[11px] uppercase tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-edge)] sm:block">
                {s.cta} →
              </span>
            </Link>
          ))}
        </div>

        <div className="flex flex-col gap-4 self-start">
          <div className="rotate-[0.6deg] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] p-4 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[2px] text-[#141118]">Następny duży cel</span>
            <div className="mt-2 flex items-center gap-3">
              <Art src={ggArt('frameGold')} className="w-16" />
              <span>
                <span className="block font-display text-xl uppercase text-[#141118]">Ramka Solar</span>
                <span className="font-ui text-sm text-[#3a2f1c]">poziom 25 · ok. 2 dni grania</span>
              </span>
            </div>
          </div>
          <div className="-rotate-[0.6deg] border-[3px] border-dashed border-[var(--gg-sketch)] p-4">
            <span className="font-ui text-[14px] text-[var(--gg-ink)]">
              Zadania i skrzynka dnia są teraz w zakładce <b>Dziś</b>, żeby nie trzeba było ich tu szukać.
            </span>
            <Link href="/previewtest/home" className="mt-2 block font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-link)]">
              Zobacz Dziś →
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
