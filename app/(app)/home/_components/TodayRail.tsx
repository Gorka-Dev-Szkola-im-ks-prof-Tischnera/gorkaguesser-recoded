import type { ReactNode } from 'react'
import Link from 'next/link'
import LinkPending from '@/components/shell/LinkPending'
import { ggIcon } from '@/lib/ggAssets'
import { plural } from '@/lib/mapCoverage'
import { cn } from '@/lib/utils'
import Countdown from './Countdown'

/* eslint-disable @next/next/no-img-element -- icon art at fixed sizes */

export type PuzzleState = 'none' | 'fresh' | 'started' | 'solved' | 'played'

export interface TodayData {
  puzzle: { state: PuzzleState; solvers: number }
  /** Today's daily quests. `total` is 0 until the window is drawn (the
   *  season-pass page or a finished game draws it). */
  quests: { done: number; total: number; claimable: number; expected: number }
  chestReady: boolean
  streak: number
}

/**
 * The "Dziś" strip: everything that resets today, each one a card that links
 * to where you finish it. A sideways rail on a phone (snap-scrolling, so the
 * menu above stays one screen), a column beside the tiles from `lg`.
 *
 * Signed out it pitches the account instead and keeps the two things a guest
 * can actually use: the shop rotation and the ranking.
 */
export default function TodayRail({
  today,
  rotationAt,
  serverNow,
}: {
  /** null for a guest. */
  today: TodayData | null
  /** Next shop rotation, epoch ms (next UTC midnight). */
  rotationAt: number
  serverNow: number
}) {
  const shopCard = (
    <TodayCard
      href="/shop"
      icon={ggIcon('object', 'shopping-cart')}
      tone="var(--gg-yellow)"
      title="Rotacja sklepu"
      tilt={0.6}
    >
      Zmiana za <Countdown target={rotationAt} serverNow={serverNow} />
    </TodayCard>
  )

  return (
    <section aria-labelledby="gg-today-h" className="flex min-w-0 flex-col gap-1">
      <h2 id="gg-today-h" className="m-0 flex items-center gap-2.5">
        <span
          className="inline-block -rotate-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3 py-0.5 font-display text-[22px] uppercase leading-tight tracking-[1px] text-white shadow-[3px_3px_0_var(--gg-shadow)]"
          style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
        >
          Dziś
        </span>
        <span aria-hidden className="h-1 flex-1" style={{ background: 'repeating-linear-gradient(90deg, var(--gg-yellow) 0 16px, transparent 16px 26px)' }} />
      </h2>

      <div className="gg-today -mx-3 px-3 sm:-mx-5 sm:px-5 lg:mx-0 lg:px-0">
        {today ? (
          <>
            <PuzzleCard puzzle={today.puzzle} />
            <QuestCard quests={today.quests} />
            <ChestCard ready={today.chestReady} streak={today.streak} />
            {shopCard}
          </>
        ) : (
          <>
            <TodayCard
              href="/login?callbackUrl=%2Fhome"
              icon={ggIcon('object', 'key')}
              tone="var(--gg-pink)"
              title="Zaloguj szkolnym kontem"
              glow
              tilt={-0.8}
            >
              Puzzle dnia, zadania, skrzynki i versus czekają na twoje konto.
            </TodayCard>
            {shopCard}
            <TodayCard href="/leaderboard" icon={ggIcon('fun', 'trophy')} tone="var(--gg-cyan)" title="Ranking" tilt={-0.5}>
              Zobacz, kto rządzi w Górce.
            </TodayCard>
            <TodayCard href="/changelog" icon={ggIcon('fun', 'rocket')} tone="var(--gg-lime)" title="Nowości" tilt={0.7}>
              Co się zmieniło w grze.
            </TodayCard>
          </>
        )}
      </div>
    </section>
  )
}

/* ── Cards ──────────────────────────────────────────────────────────────── */

function PuzzleCard({ puzzle }: { puzzle: TodayData['puzzle'] }) {
  const solvers = puzzle.solvers > 0 ? ` Rozwiązań dziś: ${puzzle.solvers.toLocaleString('pl-PL')}.` : ''
  const copy: Record<PuzzleState, { status: string; glow: boolean; done: boolean }> = {
    none: { status: 'Dzisiejsze jeszcze się układa. Zajrzyj później.', glow: false, done: false },
    fresh: { status: `Czeka na ciebie.${solvers}`, glow: true, done: false },
    started: { status: `W trakcie, dokończ je.${solvers}`, glow: true, done: false },
    solved: { status: `Ułożone! Nowe o północy UTC.${solvers}`, glow: false, done: true },
    played: { status: `Rozegrane. Nowe o północy UTC.${solvers}`, glow: false, done: true },
  }
  const c = copy[puzzle.state]
  return (
    <TodayCard
      href="/puzzle"
      icon={ggIcon('fun', 'puzzle')}
      tone="var(--gg-cyan)"
      title="Puzzle dnia"
      glow={c.glow}
      done={c.done}
      tilt={-0.6}
    >
      {c.status}
    </TodayCard>
  )
}

function QuestCard({ quests }: { quests: TodayData['quests'] }) {
  const total = quests.total || quests.expected
  const pct = total > 0 ? Math.round((quests.done / total) * 100) : 0
  let status: string
  if (quests.claimable > 0) status = `Do odebrania: ${quests.claimable}`
  else if (quests.total === 0) status = `${quests.expected} ${plural(quests.expected, 'nowe zadanie', 'nowe zadania', 'nowych zadań')} na dziś`
  else if (quests.done >= quests.total) status = 'Wszystkie zrobione'
  else status = `Zrobione: ${quests.done} z ${quests.total}`

  return (
    <TodayCard
      href="/level-rewards"
      icon={ggIcon('fun', 'checkmark')}
      tone="var(--gg-lime)"
      title="Zadania dnia"
      glow={quests.claimable > 0}
      done={quests.total > 0 && quests.done >= quests.total && quests.claimable === 0}
      progress={pct}
      tilt={0.5}
    >
      {status}
    </TodayCard>
  )
}

function ChestCard({ ready, streak }: { ready: boolean; streak: number }) {
  const run = streak > 0 ? `Seria: ${streak} ${plural(streak, 'dzień', 'dni', 'dni')}.` : 'Zacznij serię.'
  return (
    <TodayCard
      href="/level-rewards"
      icon={ggIcon('fun', 'treasure-chest')}
      tone="var(--gg-orange)"
      title="Skrzynka dnia"
      glow={ready}
      done={!ready}
      tilt={-0.4}
    >
      {ready ? `Do odebrania! ${run}` : `Odebrana. ${run}`}
    </TodayCard>
  )
}

function TodayCard({
  href,
  icon,
  tone,
  title,
  glow = false,
  done = false,
  progress,
  tilt,
  children,
}: {
  href: string
  icon: string
  tone: string
  title: string
  /** Something to collect: the card pulses (gg-claimable). */
  glow?: boolean
  /** Finished for today: the icon box goes lime. */
  done?: boolean
  /** 0..100 bar under the status line. */
  progress?: number
  tilt: number
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      className={cn(
        'gg-surface-flat relative flex min-h-[76px] w-[min(250px,72vw)] items-center gap-3 px-3 py-2.5 no-underline transition-[translate] duration-150 hover:-translate-y-0.5 lg:w-full',
        glow && 'gg-claimable',
      )}
      style={{ rotate: `${tilt}deg` }}
    >
      <span
        className="flex h-11 w-11 flex-none items-center justify-center rounded-[4px] border-2 border-[var(--gg-edge)] shadow-[2px_2px_0_var(--gg-shadow)]"
        style={{ background: done ? 'var(--gg-lime)' : tone }}
      >
        <img src={done ? ggIcon('fun', 'checkmark') : icon} alt="" aria-hidden draggable={false} className="w-7" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-ui text-[14px] font-bold leading-tight text-[var(--gg-ink)]">{title}</span>
        <span className="font-ui text-[12px] leading-snug text-[var(--gg-muted)]">{children}</span>
        {progress !== undefined && (
          <span className="gg-track mt-1 block h-2.5" aria-hidden>
            {progress > 0 && <span className="gg-track-fill" style={{ width: `calc(${progress}% - 6px)`, insetBlock: '2px' }} />}
          </span>
        )}
      </span>
      <LinkPending variant="dock" />
    </Link>
  )
}
