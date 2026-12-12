import type { CSSProperties, ReactNode } from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { GGIcon } from '@/components/gg'
import type { ProfileSocial } from '@/lib/profileSocialTypes'

/*
 * The stat cards on a profile: the human versus record, the daily puzzle and
 * the live season pass. Each is a die-cut card with a tape label, in the
 * BotEloCard's family, and takes the profile theme's card colour as `style`.
 * No hooks: renders anywhere.
 */

const nf = (n: number) => n.toLocaleString('pl-PL')

function Card({
  label,
  tone,
  ink = '#141118',
  tilt,
  style,
  className,
  children,
}: {
  label: string
  tone: string
  ink?: string
  tilt: string
  style?: CSSProperties
  className?: string
  children: ReactNode
}) {
  return (
    <section
      aria-label={label}
      style={style}
      className={cn(
        'relative border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-4 pt-5 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]',
        tilt,
        className,
      )}
    >
      <span
        className="absolute -top-3 left-3 -rotate-2 border-2 border-[var(--gg-edge)] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[2px] shadow-[2px_2px_0_var(--gg-shadow)]"
        style={{ background: tone, color: ink }}
      >
        {label}
      </span>
      {children}
    </section>
  )
}

function Figure({ value, label, shadow }: { value: string; label: string; shadow?: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 text-center">
      <span
        className="font-num text-[26px] leading-none text-[var(--gg-ink)]"
        style={shadow ? { textShadow: `2px 2px 0 ${shadow}` } : undefined}
      >
        {value}
      </span>
      <span className="font-mono text-[11px] font-bold uppercase leading-tight tracking-[1px] text-[var(--gg-meta)]">{label}</span>
    </div>
  )
}

/** Matches, wins, win rate, the best mode and the best run of wins, against people. */
export function VersusCard({ versus, style, className }: { versus: ProfileSocial['versus']; style?: CSSProperties; className?: string }) {
  const empty = versus.matches === 0
  return (
    <Card label="Versus" tone="var(--gg-pink)" ink="#141118" tilt="rotate-[0.4deg]" style={style} className={className}>
      {empty ? (
        <p className="m-0 flex items-center gap-2.5 font-hand text-[20px] leading-tight text-[var(--gg-muted)]">
          <GGIcon group="fun" name="target" size={34} className="opacity-60" />
          jeszcze bez meczów z ludźmi
        </p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Figure value={nf(versus.matches)} label="Mecze" />
            <Figure value={nf(versus.wins)} label="Wygrane" shadow="var(--gg-pink)" />
            <Figure value={versus.winRate === null ? '–' : `${versus.winRate}%`} label="Skuteczność" />
          </div>
          <dl className="m-0 mt-3.5 flex flex-col gap-1.5 border-t-2 border-dashed border-[var(--gg-rule)] pt-3">
            {versus.bestMode && (
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <dt className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">Najlepszy tryb</dt>
                <dd className="m-0 font-ui text-[14px] font-bold text-[var(--gg-ink)]">
                  {versus.bestMode.label}
                  <span className="ml-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                    {versus.bestMode.wins}/{versus.bestMode.matches}
                  </span>
                </dd>
              </div>
            )}
            {versus.bestStreak > 0 && (
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <dt className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">Seria wygranych</dt>
                <dd className="m-0 font-num text-[15px] text-[var(--gg-ink)]">{versus.bestStreak}</dd>
              </div>
            )}
          </dl>
          {versus.modes.length > 1 && (
            <ul className="m-0 mt-3 flex list-none flex-wrap gap-1.5 p-0" aria-label="Wygrane w trybach">
              {versus.modes.slice(0, 6).map((m, i) => (
                <li
                  key={m.mode}
                  className={cn(
                    'border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.5px] text-[var(--gg-ink)]',
                    i % 2 ? 'rotate-1' : '-rotate-1',
                  )}
                >
                  {m.label} <span className="text-[var(--gg-meta)]">{m.wins}/{m.matches}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  )
}

function timeLabel(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Daily puzzles solved and the fastest solve. */
export function PuzzleCard({ puzzles, style, className }: { puzzles: ProfileSocial['puzzles']; style?: CSSProperties; className?: string }) {
  return (
    <Card label="Puzzle" tone="var(--gg-cyan)" tilt="-rotate-[0.5deg]" style={style} className={className}>
      <div className="flex items-center gap-3">
        <GGIcon group="fun" name="puzzle" size={40} className={puzzles.solved === 0 ? 'opacity-40 grayscale' : undefined} />
        <div className="grid flex-1 grid-cols-2 gap-2">
          <Figure value={nf(puzzles.solved)} label="Ułożone" shadow="var(--gg-cyan)" />
          <Figure value={puzzles.bestMs === null ? '–' : timeLabel(puzzles.bestMs)} label="Najszybciej" />
        </div>
      </div>
    </Card>
  )
}

/** The live season's pass tier, with the bar to the next tier. */
export function PassCard({
  pass,
  self,
  style,
  className,
}: {
  pass: NonNullable<ProfileSocial['pass']>
  /** Own profile: the card links to the pass. */
  self?: boolean
  style?: CSSProperties
  className?: string
}) {
  const body = (
    <>
      <div className="flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">{pass.seasonLabel}</span>
          <span className="mt-1 flex items-baseline gap-1.5">
            <span className="font-num text-[30px] leading-none text-[var(--gg-ink)]" style={{ textShadow: '2px 2px 0 var(--gg-lime)' }}>
              {pass.tier}
            </span>
            <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">/ {pass.max} poziom karnetu</span>
          </span>
        </div>
        <GGIcon group="nature" name="star" size={36} className="flex-none" />
      </div>
      <div
        className="relative mt-3 h-4 border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]"
        role="progressbar"
        aria-valuenow={pass.maxed ? 100 : pass.pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={pass.maxed ? 'Karnet ukończony' : `Postęp do poziomu ${pass.tier + 1} karnetu`}
      >
        <span className="absolute inset-y-0 left-0 bg-[var(--gg-lime)]" style={{ width: `${pass.maxed ? 100 : Math.max(pass.pct, 3)}%` }} />
      </div>
      {pass.maxed && (
        <p className="m-0 mt-2 font-hand text-[18px] leading-tight text-[var(--gg-ink)]">cały karnet zaliczony!</p>
      )}
    </>
  )
  return (
    <Card label="Karnet" tone="var(--gg-lime)" tilt="rotate-[0.5deg]" style={style} className={className}>
      {self ? (
        <Link href="/level-rewards" className="block min-h-11 text-inherit no-underline" aria-label={`Karnet: poziom ${pass.tier} z ${pass.max}. Otwórz karnet`}>
          {body}
        </Link>
      ) : (
        body
      )}
    </Card>
  )
}
