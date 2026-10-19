import Link from 'next/link'
import { cn } from '@/lib/utils'
import { ggIcon } from '@/lib/ggAssets'
import { GGCurrencyIcon, GGGrain, GGNum, GGSticker } from '@/components/gg'
import { Art, GainBar } from '../_ui'

/*
 * CONCEPT: the end-of-game screen as the hub of the loop.
 *
 * Built on the live GameSummary's own frame (the pink and purple grain wall,
 * the floating stickers, one narrow column) so it reads as the same screen.
 * What is new is the "Ta gra ruszyła" card: every system the game just moved,
 * with the gained part of each bar drawn in lime, and a primary button chosen
 * for the player instead of a bare "play again".
 */

const ROUNDS = [
  { n: 1, name: 'Sala 214, drugie piętro', score: 4820 },
  { n: 2, name: 'Szatnia przy sali gimnastycznej', score: 3110 },
  { n: 3, name: 'Biblioteka', score: 4975 },
  { n: 4, name: 'Korytarz przy sekretariacie', score: 1890 },
  { n: 5, name: 'Stołówka', score: 3655 },
]

const scoreInk = (s: number) => (s >= 4500 ? 'var(--gg-tealtxt)' : s >= 3000 ? '#C98A00' : 'var(--gg-pink)')

/** Same tile the live summary uses for coins, gems and XP. */
function RewardTile({ value, label, ink, tilt, kind }: { value: string; label: string; ink: string; tilt: string; kind: 'coins' | 'gems' | 'xp' }) {
  return (
    <div className={`border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-2 py-3.5 text-center shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] ${tilt}`}>
      <GGNum className="block text-[26px]" style={{ color: ink, textShadow: '2px 2px 0 var(--gg-edge)' }}>{value}</GGNum>
      <span className="mt-1 flex items-center justify-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
        <GGCurrencyIcon kind={kind} size={13} />
        {label}
      </span>
    </div>
  )
}

/** Dark title bar over a cream body: the live summary's "Szczegóły rund" card. */
function Card({ title, aside, tilt, children }: { title: string; aside?: React.ReactNode; tilt: string; children: React.ReactNode }) {
  return (
    <div className={`w-full overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_2px_var(--gg-halo),5px_6px_0_var(--gg-shadow)] ${tilt}`}>
      <div className="flex items-center justify-between border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-4 py-2.5">
        <span className="font-num text-[13px] tracking-[2px] text-white">{title}</span>
        {aside}
      </div>
      {children}
    </div>
  )
}

function QuestLine({
  icon,
  title,
  note,
  before,
  after,
  count,
  reward,
  claimable = false,
}: {
  icon: string
  title: string
  note: string
  before: number
  after: number
  count: string
  reward: React.ReactNode
  claimable?: boolean
}) {
  return (
    <div className="flex items-center gap-3 border-b-2 border-dashed border-[var(--gg-rule)] px-4 py-3 last:border-b-0">
      <span
        className={cn(
          'flex h-10 w-10 flex-none items-center justify-center rounded-[4px] border-2 border-[var(--gg-edge)]',
          claimable ? 'bg-[var(--gg-lime)]' : 'bg-[var(--gg-paper)]',
        )}
      >
        <Art src={claimable ? ggIcon('fun', 'checkmark') : icon} className="w-7" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate font-ui text-[14px] font-bold text-[var(--gg-ink)]">{title}</span>
          <GGNum className="flex-none text-xs text-[var(--gg-muted)]">{count}</GGNum>
        </span>
        <GainBar before={before} after={after} height={12} className="mt-1.5" />
        <span className="mt-1 block font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-tealtxt)]">{note}</span>
      </span>
      <span className="flex flex-none flex-col items-end gap-1.5">
        {reward}
        {claimable && (
          <span className="-rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-0.5 font-display text-[11px] uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-edge)]">
            Odbierz
          </span>
        )}
      </span>
    </div>
  )
}

const xp = (v: string) => (
  <span className="inline-flex items-center gap-1">
    <GGCurrencyIcon kind="xp" size={14} />
    <GGNum className="text-[13px] text-[#9B6BE0]">{v}</GGNum>
  </span>
)

export default function ConceptSummaryPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#140B20]">
      <GGGrain colors={['#7B2FF2', '#B18FE0', '#FF3D9A']} back="#140B20" speed={1} softness={0.85} intensity={0.5} grain={0.6} />

      <GGSticker art="blobCelebrate" rotate={8} float={4} className="absolute right-[6%] top-[6%] w-[104px] sm:w-[160px]" />
      <GGSticker art="star" rotate={-12} float={3.4} delay={0.4} className="absolute left-[5%] top-[15%] w-[54px] sm:w-[76px]" />
      <GGSticker art="checkerHeart" rotate={6} float={4.6} delay={0.8} className="absolute bottom-[10%] left-[8%] hidden w-[84px] sm:block" />
      <GGSticker art="sparkleWhite" float={3} delay={0.2} className="absolute right-[18%] top-[48%] hidden w-[34px] lg:block" />

      <div className="relative mx-auto flex w-full max-w-[600px] flex-col items-center gap-4 px-4 py-10 pb-24">
        <span className="-rotate-3 border-[3px] border-[#141118] bg-[var(--gg-yellow)] px-5 py-2 font-hand text-[26px] text-[#141118] shadow-[0_0_0_3px_#F3ECDE,5px_6px_0_rgb(0_0_0_/_0.4)] sm:text-[30px]">
          Koniec gry!
        </span>

        <div className="text-center">
          <p className="m-0 font-num text-[64px] leading-none tabular-nums text-white sm:text-[88px]" style={{ textShadow: '4px 4px 0 var(--gg-purple)' }}>
            18 450
          </p>
          <p className="mb-0 mt-1.5 font-mono text-[12px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">
            / 25 000 punktów (74%)
          </p>
        </div>

        <div
          className="flex -rotate-[1.5deg] items-center gap-3 border-[3px] border-[#141118] bg-[var(--gg-lime)] px-4 py-2.5 shadow-[0_0_0_3px_#F3ECDE,4px_5px_0_rgb(0_0_0_/_0.4)]"
          style={{ animation: 'ggslam 0.45s cubic-bezier(0.2, 1.4, 0.4, 1) 0.35s backwards' }}
        >
          <Art src={ggIcon('fun', 'rocket')} className="w-[30px]" />
          <span className="font-ui text-[15px] font-bold text-[#141118] sm:text-base">Poziom 24! Srebrna skrzynka czeka w Karnecie</span>
        </div>

        <div className="grid w-full grid-cols-3 gap-3">
          <RewardTile value="+184" label="Monety" ink="var(--gg-yellow)" tilt="-rotate-1" kind="coins" />
          <RewardTile value="+2" label="Gemy" ink="var(--gg-cyan)" tilt="rotate-[0.8deg]" kind="gems" />
          <RewardTile value="+552" label="XP" ink="#B18FE0" tilt="-rotate-[0.7deg]" kind="xp" />
        </div>

        {/* ── NEW: everything this game moved ─────────────────────────── */}
        <span className="mt-3 -rotate-2 font-hand text-[26px] text-[var(--gg-yellow)]" style={{ textShadow: '2px 2px 0 rgb(0 0 0 / 0.45)' }}>
          ta gra ruszyła ✦
        </span>

        <Card
          title="ZADANIA"
          tilt="rotate-[0.4deg]"
          aside={<span className="font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-lime)]">2 do odebrania</span>}
        >
          <QuestLine icon={ggIcon('fun', 'dice')} title="Zagraj 3 gry solo" note="ukończone tą grą" before={66} after={100} count="3 / 3" reward={xp('+150')} claimable />
          <QuestLine icon={ggIcon('fun', 'target')} title="15 000 pkt w jednej grze" note="ukończone tą grą" before={0} after={100} count="18 450" reward={xp('+120')} claimable />
          <QuestLine
            icon={ggIcon('nature', 'map-pin')}
            title="10 rund na 4 500+ (tydzień)"
            note="+2 tą grą"
            before={40}
            after={60}
            count="6 / 10"
            reward={
              <span className="inline-flex items-center gap-1">
                <GGCurrencyIcon kind="gems" size={14} />
                <GGNum className="text-[13px] text-[var(--gg-cyan)]">+5</GGNum>
              </span>
            }
          />
        </Card>

        <Card title="KARNET · SERIA · RANKING" tilt="-rotate-[0.4deg]">
          <div className="px-4 py-3.5">
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
              <span>Poziom 23 → 24</span>
              <span>640 + 552 XP</span>
            </div>
            <GainBar before={64} after={100} height={18} className="mt-1.5" />
          </div>
          <div className="grid grid-cols-2 border-t-2 border-dashed border-[var(--gg-rule)]">
            <div className="flex items-center gap-2.5 border-r-2 border-dashed border-[var(--gg-rule)] px-4 py-3">
              <Art src={ggIcon('nature', 'fire')} className="w-9" />
              <span>
                <GGNum className="block text-2xl text-[var(--gg-orange)]">6 dni</GGNum>
                <span className="font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-tealtxt)]">dzisiaj zaliczone ✓</span>
              </span>
            </div>
            <div className="flex items-center gap-2.5 px-4 py-3">
              <Art src={ggIcon('fun', 'trophy')} className="w-9" />
              <span>
                <GGNum className="block text-2xl text-[var(--gg-ink)]">#14 <span className="text-sm text-[var(--gg-tealtxt)]">▲3</span></GGNum>
                <span className="font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">wyprzedziłeś bartek_k</span>
              </span>
            </div>
          </div>
        </Card>

        {/* ── Actions: the primary is picked for the player ───────────── */}
        <div className="mt-2 flex w-full flex-col gap-3">
          <button
            type="button"
            className="flex w-full -rotate-[0.6deg] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[4px] border-[3px] border-[#141118] bg-[var(--gg-pink)] px-4 py-3 text-white shadow-[0_0_0_3px_#F3ECDE,5px_7px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 gg-press hover:-translate-x-0.5 hover:-translate-y-[3px]"
          >
            <span className="font-display text-[19px] uppercase tracking-[1.5px]" style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}>
              Odbierz 2 zadania · +270 XP
            </span>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#FFE9F4]">i od razu otwórz skrzynkę z poziomu 24</span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/previewtest/wynik"
              className="gg-chrome flex items-center justify-center gap-2 px-4 py-3 font-display text-[14px] uppercase tracking-[2px] no-underline"
            >
              <Art src={ggIcon('ui', 'refresh')} className="w-4" />
              Jeszcze raz
            </Link>
            <Link
              href="/previewtest/graj"
              className="flex items-center justify-center gap-2 border-[3px] border-dashed border-[#9587AE] px-4 py-3 font-mono text-[12px] font-bold uppercase tracking-[1px] text-[#F5EDFF] no-underline transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
            >
              <Art src={ggIcon('fun', 'puzzle')} className="w-5" />
              Puzzle dnia
            </Link>
          </div>
        </div>

        {/* Kept from today's summary, now below the progress. */}
        <Card title="SZCZEGÓŁY RUND" tilt="-rotate-[0.4deg]">
          {ROUNDS.map((r) => (
            <div key={r.n} className="flex items-center gap-3 border-b-2 border-dashed border-[var(--gg-rule)] px-4 py-2.5 last:border-b-0">
              <span className="flex-none font-mono text-[11px] font-bold text-[var(--gg-meta)]">{r.n}</span>
              <span className="min-w-0 flex-1 truncate font-ui text-[13px] text-[var(--gg-ink)]">{r.name}</span>
              <span className="flex-none font-num text-[15px] tabular-nums" style={{ color: scoreInk(r.score) }}>
                {r.score.toLocaleString('pl-PL')}
              </span>
            </div>
          ))}
        </Card>

        {/* Doors into modes the player has not touched today. */}
        <div className="mt-1 flex w-full flex-wrap justify-center gap-2.5">
          {[
            { icon: ggIcon('fun', 'chess-pawn'), label: 'Pokonaj Wąchałę · +3 gemy' },
            { icon: ggIcon('emoji', 'fist-bump'), label: 'Wyzwij kasia_7 na te same 5 zdjęć' },
          ].map((s, i) => (
            <Link
              key={s.label}
              href="/previewtest/graj"
              className={cn(
                'inline-flex items-center gap-2 border-2 border-[var(--gg-edge)] bg-[#241B33] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#F5EDFF] no-underline shadow-[3px_3px_0_rgb(0_0_0_/_0.45)] transition-transform hover:-translate-y-0.5',
                i % 2 ? 'rotate-[0.8deg]' : '-rotate-[0.8deg]',
              )}
            >
              <Art src={s.icon} className="w-5" />
              {s.label}
            </Link>
          ))}
        </div>

        <Link href="/previewtest/home" className="self-center font-mono text-[11px] text-[#C9A6FF] no-underline hover:text-[var(--gg-pink)]">
          ← Dziś
        </Link>
      </div>
    </div>
  )
}
