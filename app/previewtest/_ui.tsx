import Link from 'next/link'
import { cn } from '@/lib/utils'
import { GGChip, GGMeta, GGNum, GGSurface } from '@/components/gg'

/*
 * Shared pieces for the /previewtest concept pages. Every number on those
 * pages is a placeholder: nothing here reads the database or the session.
 */

/** A plain <img> for the art and icon set, so the pages stay light. */
export function Art({ src, className, style }: { src: string; className?: string; style?: React.CSSProperties }) {
  /* eslint-disable-next-line @next/next/no-img-element */
  return <img src={src} alt="" aria-hidden draggable={false} className={cn('select-none', className)} style={style} />
}

/**
 * Progress that shows what THIS game added: the old fill stays pink, the part
 * the game just earned is a lime block with its own label. That is the core
 * idea of the redesign: the player sees every system move after every game.
 */
export function GainBar({
  before,
  after,
  height = 16,
  className,
}: {
  before: number
  after: number
  height?: number
  className?: string
}) {
  const b = Math.max(0, Math.min(100, before))
  const a = Math.max(b, Math.min(100, after))
  return (
    <div
      className={cn('gg-track', className)}
      style={{ height }}
      role="progressbar"
      aria-valuenow={Math.round(a)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      {b > 0 && <span className="gg-track-fill" style={{ width: `calc(${b}% - 6px)` }} />}
      {a > b && (
        <span
          className="absolute inset-y-[3px] rounded-[7px] border-l-2 border-[var(--gg-edge)]"
          style={{
            left: `calc(${b}% - 3px)`,
            width: `calc(${a - b}% ${a >= 100 ? '- 3px' : ''})`,
            background: 'repeating-linear-gradient(45deg, var(--gg-lime) 0 10px, #b6ee5a 10px 20px)',
            boxShadow: 'inset 0 2px 3px rgb(255 255 255 / 0.5)',
          }}
        />
      )}
    </div>
  )
}

/** Small numbered heading used on every concept page. */
export function ConceptHeading({
  index,
  title,
  hint,
  action,
}: {
  index: string
  title: string
  hint?: string
  action?: React.ReactNode
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <span className="flex h-10 w-10 flex-none -rotate-2 items-center justify-center rounded-[4px] border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] font-num text-base text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
        {index}
      </span>
      <h2
        className="m-0 font-display text-[clamp(1.4rem,3.4vw,2.1rem)] uppercase leading-none tracking-[1px] text-[var(--gg-ink)]"
        style={{ textShadow: '3px 3px 0 var(--gg-numshadow)' }}
      >
        {title}
      </h2>
      {hint && <GGMeta className="inline">{hint}</GGMeta>}
      <span
        className="h-1 min-w-10 flex-1"
        style={{ background: 'repeating-linear-gradient(90deg, var(--gg-yellow) 0 16px, transparent 16px 26px)' }}
      />
      {action}
    </div>
  )
}

/** Reward line: icon + amount, used in quest rows and summaries. */
export function Reward({ icon, value, tone, big = false }: { icon: string; value: string; tone: string; big?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1">
      <Art src={icon} className={big ? 'w-8' : 'w-5'} />
      <GGNum className={cn(big ? 'text-xl' : 'text-sm', tone)}>{value}</GGNum>
    </span>
  )
}

/**
 * One row of the day plan / quest list. `href` points at the mode that
 * finishes it, so a quest is never a dead line of text.
 */
export function TaskRow({
  icon,
  title,
  sub,
  done = false,
  claimable = false,
  progress,
  reward,
  href,
  cta = 'Graj',
}: {
  icon: string
  title: string
  sub?: string
  done?: boolean
  claimable?: boolean
  progress?: { before: number; after?: number; label: string }
  reward?: React.ReactNode
  href?: string
  cta?: string
}) {
  return (
    <GGSurface
      variant="flat"
      className={cn(
        'flex flex-wrap items-center gap-3.5 px-4 py-3 sm:flex-nowrap',
        done && !claimable && 'opacity-60',
        claimable && 'gg-claimable',
      )}
    >
      <span
        className={cn(
          'flex h-12 w-12 flex-none items-center justify-center rounded-[4px] border-2 border-[var(--gg-edge)]',
          done ? 'bg-[var(--gg-lime)]' : 'bg-[var(--gg-paper)]',
        )}
      >
        <Art src={done ? '/gg/icons/fun/fun_checkmark.png' : icon} className="w-8" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block font-ui text-[15px] font-bold text-[var(--gg-ink)]', done && !claimable && 'line-through')}>
          {title}
        </span>
        {sub && <GGMeta className="mt-0.5">{sub}</GGMeta>}
        {progress && (
          <span className="mt-2 flex items-center gap-2.5">
            <GainBar before={progress.before} after={progress.after ?? progress.before} height={12} className="flex-1" />
            <GGNum className="text-xs text-[var(--gg-muted)]">{progress.label}</GGNum>
          </span>
        )}
      </span>
      {reward && <span className="flex flex-none items-center gap-2.5">{reward}</span>}
      {claimable ? (
        <GGChip tone="lime" tilt className="flex-none cursor-pointer text-[11px]">
          Odbierz
        </GGChip>
      ) : href && !done ? (
        <Link
          href={href}
          className="flex-none -rotate-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3 py-1.5 font-ui text-xs font-bold uppercase tracking-[1px] text-white no-underline shadow-[2px_2px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5"
        >
          {cta} →
        </Link>
      ) : null}
    </GGSurface>
  )
}

/** "Placeholder" ribbon so nobody mistakes a concept number for real data. */
export function MockNote({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 border-2 border-dashed border-[var(--gg-sketch)] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[1.5px] text-[var(--gg-meta)]">
      {children}
    </span>
  )
}
