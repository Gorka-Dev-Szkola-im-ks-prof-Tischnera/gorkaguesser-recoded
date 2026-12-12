import { cn } from '@/lib/utils'

/**
 * Rarity, stamps and corner flags — the loud little labels stuck onto cards.
 */

export const GG_RARITY = {
  common: { label: 'Pospolity', bg: '#9587AE', ink: '#141118' },
  uncommon: { label: 'Niepospolity', bg: 'var(--gg-lime)', ink: '#141118' },
  rare: { label: 'Rzadki', bg: 'var(--gg-cyan)', ink: '#141118' },
  epic: { label: 'Epicki', bg: 'var(--gg-purple)', ink: '#ffffff' },
  legendary: { label: 'Legendarny', bg: 'var(--gg-yellow)', ink: '#141118' },
  limited: { label: 'Limitowany', bg: 'var(--gg-pink)', ink: '#ffffff' },
} as const

export type GGRarity = keyof typeof GG_RARITY

/** Torn tape strip carrying the rarity, pinned to the top-left of a card. */
export function GGRarityTape({
  rarity,
  label,
  className,
}: {
  rarity: GGRarity
  label?: React.ReactNode
  className?: string
}) {
  const r = GG_RARITY[rarity] ?? GG_RARITY.common
  return (
    <span
      className={cn(
        'inline-block self-start -rotate-[1.5deg] border-2 border-[var(--gg-edge)] px-[7px] py-0.5',
        'font-mono text-[11px] font-bold uppercase tracking-[2px] shadow-[1px_1px_0_var(--gg-shadow)]',
        className,
      )}
      style={{ background: r.bg, color: r.ink }}
    >
      {label ?? r.label}
    </span>
  )
}

/**
 * Corner flag hanging off the left edge of a card — "-50% WYPRZEDAŻ",
 * "LIMITOWANE", "✓ POSIADASZ".
 */
export function GGCornerFlag({
  tone = 'pink',
  className,
  children,
}: {
  tone?: 'pink' | 'lime' | 'yellow' | 'ink' | 'muted'
  className?: string
  children: React.ReactNode
}) {
  const TONE = {
    pink: 'bg-[var(--gg-pink)] text-white',
    lime: 'bg-[var(--gg-lime)] text-[#141118]',
    yellow: 'bg-[var(--gg-yellow)] text-[#141118]',
    ink: 'bg-[var(--gg-deep)] text-white',
    muted: 'bg-[var(--gg-track)] text-[var(--gg-ink)]',
  } as const
  return (
    <span
      className={cn(
        'absolute -left-2 top-2.5 z-[2] -rotate-[4deg] border-2 border-[var(--gg-edge)] px-[9px] py-[3px]',
        'font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]',
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

/** WYGRANA / PRZEGRANA rubber stamp, slapped across a result card. */
export function GGStamp({
  tone = 'lime',
  className,
  children,
}: {
  tone?: 'lime' | 'pink' | 'yellow'
  className?: string
  children: React.ReactNode
}) {
  const COLOUR = {
    lime: 'var(--gg-lime)',
    pink: 'var(--gg-pink)',
    yellow: 'var(--gg-yellow)',
  } as const
  return (
    <span
      className={cn('gg-stamp inline-block text-2xl', className)}
      style={{ color: COLOUR[tone] }}
    >
      {children}
    </span>
  )
}

/** Circled step number — the 1·2·3 down the side of a how-it-works list. */
export function GGStepNumber({
  n,
  tone = 'pink',
  size = 46,
  className,
}: {
  n: React.ReactNode
  tone?: 'pink' | 'yellow' | 'lime' | 'purple' | 'cyan'
  size?: number
  className?: string
}) {
  const TONE = {
    pink: 'bg-[var(--gg-pink)] text-white',
    yellow: 'bg-[var(--gg-yellow)] text-[#141118]',
    lime: 'bg-[var(--gg-lime)] text-[#141118]',
    purple: 'bg-[var(--gg-purple)] text-white',
    cyan: 'bg-[var(--gg-cyan)] text-[#141118]',
  } as const
  return (
    <span
      className={cn(
        'flex flex-none items-center justify-center border-[3px] border-[var(--gg-edge)]',
        'font-num shadow-[3px_3px_0_var(--gg-shadow)] -rotate-[4deg]',
        TONE[tone],
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.55 }}
    >
      {n}
    </span>
  )
}
