import { ggArt, type GGArtKey } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'

/* ── Auth screen furniture ────────────────────────────────────────────────
   The die-cut pieces the "07 Konto (auth)" design repeats on every card:
   the tape-labelled panel with a blob peeking over its shoulder, the Zupiter
   heading with its hard colour shadow, the dashed "ALBO" rule, the rotated
   status banner and the accent submit block.

   Local to app/(auth) so the shared components/gg vocabulary stays untouched.
   ─────────────────────────────────────────────────────────────────────────── */

export type AuthTone = 'yellow' | 'lime' | 'purple' | 'cyan' | 'pink'

export const AUTH_TONE: Record<AuthTone, { bg: string; ink: string; shadow?: string }> = {
  yellow: { bg: 'var(--gg-yellow)', ink: '#141118' },
  lime: { bg: 'var(--gg-lime)', ink: '#141118' },
  purple: { bg: 'var(--gg-purple)', ink: '#ffffff' },
  cyan: { bg: 'var(--gg-cyan)', ink: '#141118' },
  pink: { bg: 'var(--gg-pink)', ink: '#ffffff', shadow: '2px 2px 0 var(--gg-pink-deep)' },
}

/** The auth panel: hard edge, cream halo, deep offset shadow, off square. */
export function AuthCard({
  label,
  tone = 'yellow',
  blob,
  blobClassName,
  tilt = '-rotate-[0.6deg]',
  className,
  bodyClassName,
  children,
}: {
  label?: React.ReactNode
  tone?: AuthTone
  blob?: GGArtKey
  blobClassName?: string
  tilt?: string
  className?: string
  bodyClassName?: string
  children: React.ReactNode
}) {
  const t = AUTH_TONE[tone]
  return (
    <section
      className={cn(
        'relative w-full rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)]',
        'shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.5)]',
        tilt,
        className,
      )}
    >
      {label && (
        <span
          className="gg-tape absolute -top-3.5 left-[18px] z-10"
          style={{ background: t.bg, color: t.ink }}
        >
          {label}
        </span>
      )}
      {blob && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={ggArt(blob)}
          alt=""
          aria-hidden
          draggable={false}
          className={cn(
            'pointer-events-none absolute select-none',
            blobClassName ?? '-top-14 right-3.5 w-20 sm:w-24',
          )}
          style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.4))' }}
        />
      )}
      <div className={cn('flex flex-col gap-4 px-5 pb-6 pt-7 sm:px-6', bodyClassName)}>
        {children}
      </div>
    </section>
  )
}

/** Zupiter headline with the hard accent shadow the design gives each screen. */
export function AuthHeading({
  tone = 'pink',
  as: Tag = 'h1',
  className,
  children,
}: {
  tone?: AuthTone
  as?: React.ElementType
  className?: string
  children: React.ReactNode
}) {
  return (
    <Tag
      className={cn(
        'm-0 font-display text-[24px] uppercase leading-[1.08] tracking-[1px] text-[var(--gg-ink)] sm:text-[26px]',
        className,
      )}
      style={{ textShadow: `2px 2px 0 ${AUTH_TONE[tone].bg}` }}
    >
      {children}
    </Tag>
  )
}

/** Dashed rule with a micro-caps word cut into the middle. */
export function AuthDivider({ label = 'ALBO' }: { label?: string }) {
  const dash = 'repeating-linear-gradient(90deg,var(--gg-sketch) 0 8px,transparent 8px 14px)'
  return (
    <div className="flex items-center gap-2.5" role="presentation">
      <span aria-hidden className="h-[3px] flex-1" style={{ background: dash }} />
      <span className="font-mono text-[9px] font-bold tracking-[2px] text-[var(--gg-meta)]">
        {label}
      </span>
      <span aria-hidden className="h-[3px] flex-1" style={{ background: dash }} />
    </div>
  )
}

/** Rotated colour block for errors, confirmations and invite notices. */
export function AuthBanner({
  tone,
  icon,
  className,
  children,
  ...rest
}: { tone: AuthTone; icon?: React.ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  const t = AUTH_TONE[tone]
  return (
    <div
      className={cn(
        'flex items-center gap-2.5 -rotate-[0.8deg] border-[3px] border-[var(--gg-edge)] px-3 py-2.5',
        'shadow-[3px_3px_0_var(--gg-shadow)]',
        className,
      )}
      style={{ background: t.bg }}
      {...rest}
    >
      {icon}
      <span className="font-ui text-[13px] font-bold leading-[1.35]" style={{ color: t.ink }}>
        {children}
      </span>
    </div>
  )
}

/** The loud accent submit: hard edge, halo ring, shadow that punches on press. */
export function AuthSubmit({
  tone = 'pink',
  className,
  style,
  children,
  ...rest
}: { tone?: AuthTone } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const t = AUTH_TONE[tone]
  return (
    <button
      className={cn(
        'flex w-full cursor-pointer items-center justify-center gap-2 rounded-[4px]',
        'border-[3px] border-[var(--gg-edge)] px-4 py-3.5',
        'font-display text-[17px] uppercase leading-none tracking-[1.5px] sm:text-[18px]',
        'shadow-[0_0_0_3px_var(--gg-halo),5px_7px_0_var(--gg-edge)]',
        'transition-[transform,box-shadow] duration-150',
        'enabled:hover:-translate-x-0.5 enabled:hover:-translate-y-[3px]',
        'enabled:hover:shadow-[0_0_0_3px_var(--gg-halo),8px_10px_0_var(--gg-edge)]',
        'enabled:active:translate-x-[3px] enabled:active:translate-y-1',
        'enabled:active:shadow-[0_0_0_3px_var(--gg-halo),1px_2px_0_var(--gg-edge)]',
        'disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
      style={{ background: t.bg, color: t.ink, textShadow: t.shadow, ...style }}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Micro-chip that sits inside a field showing how much room is left. */
export function AuthCountChip({ over, children }: { over: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'border-2 border-[var(--gg-edge)] px-1.5 py-px font-mono text-[9px] font-bold tracking-[1px]',
        over ? 'bg-[var(--gg-pink)] text-white' : 'bg-[var(--gg-track)] text-[var(--gg-meta)]',
      )}
    >
      {children}
    </span>
  )
}

/** Body copy inside a card — Pakenham, muted. */
export function AuthText({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <p className={cn('m-0 font-ui text-[14px] leading-[1.5] text-[var(--gg-muted)]', className)}>
      {children}
    </p>
  )
}

/** "Nie masz konta? …" footer line. */
export function AuthSwitch({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span className={cn('text-center font-ui text-[13px] text-[var(--gg-muted)]', className)}>
      {children}
    </span>
  )
}
