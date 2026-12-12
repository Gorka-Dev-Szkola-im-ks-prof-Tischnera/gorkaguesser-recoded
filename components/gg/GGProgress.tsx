import { cn } from '@/lib/utils'
import { GGMeta, GGNum } from './GGText'

/** Conic-gradient XP ring — the hero's level dial. */
export function GGXPRing({
  level,
  percent,
  size = 172,
  label = 'POZIOM',
  className,
}: {
  level: number | string
  percent: number
  size?: number
  label?: string
  className?: string
}) {
  const pct = Math.max(0, Math.min(100, percent))
  return (
    <div
      className={cn(
        'rounded-full border-[3px] border-[var(--gg-edge)] p-[13px]',
        'shadow-[0_0_0_3px_var(--gg-halo),6px_8px_0_var(--gg-shadow)]',
        className,
      )}
      style={{
        width: size,
        height: size,
        background: `conic-gradient(var(--gg-pink) 0 ${pct}%, rgb(255 255 255 / 0.16) ${pct}% 100%)`,
      }}
      role="img"
      aria-label={`${label} ${level}, ${Math.round(pct)}%`}
    >
      <div className="flex h-full w-full flex-col items-center justify-center rounded-full border-[3px] border-[var(--gg-edge)] bg-[#1B1524]">
        <GGNum className="text-[52px] text-white" style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}>
          {level}
        </GGNum>
        <span className="mt-1 font-mono text-[11px] font-bold tracking-[3px] text-[#B7A8C9]">
          {label}
        </span>
      </div>
    </div>
  )
}

/** Barber-pole XP bar. */
export function GGXPBar({
  percent,
  height = 18,
  className,
}: {
  percent: number
  height?: number
  className?: string
}) {
  const pct = Math.max(0, Math.min(100, percent))
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl bg-black/45',
        'shadow-[inset_2px_3px_5px_rgb(0_0_0_/_0.5)]',
        className,
      )}
      style={{ height }}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="gg-xp-fill absolute inset-y-[3px] left-[3px] rounded-[9px]"
        style={{ width: `calc(${Math.max(pct, 2)}% - 6px)` }}
      />
    </div>
  )
}

/**
 * Conic cooldown dial with the reward art punched out of the middle — the
 * rewarded-ad tiers on the earn screen.
 */
export function GGCooldownRing({
  percent,
  colour = 'var(--gg-lime)',
  size = 76,
  children,
  className,
}: {
  percent: number
  colour?: string
  size?: number
  children?: React.ReactNode
  className?: string
}) {
  const pct = Math.max(0, Math.min(100, percent))
  return (
    <div className={cn('relative flex-none', className)} style={{ width: size, height: size }}>
      <div
        className="absolute inset-0 rounded-full border-[3px] border-[var(--gg-edge)] shadow-[3px_4px_0_var(--gg-shadow)]"
        style={{ background: `conic-gradient(${colour} 0 ${pct}%, var(--gg-track) ${pct}% 100%)` }}
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
      />
      <div className="absolute inset-2 flex items-center justify-center rounded-full border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)]">
        {children}
      </div>
    </div>
  )
}

/**
 * Quest / season meter. Runs candy-striped while in progress and flips to a
 * flat lime fill the moment it completes.
 */
export function GGQuestBar({
  percent,
  done = false,
  height = 16,
  className,
}: {
  percent: number
  done?: boolean
  height?: number
  className?: string
}) {
  const pct = Math.max(0, Math.min(100, percent))
  return (
    <div
      className={cn('gg-track', className)}
      style={{ height }}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span
        className="gg-track-fill"
        style={{
          width: `calc(${Math.max(pct, 2)}% - 6px)`,
          ...(done ? { background: 'var(--gg-lime)' } : null),
        }}
      />
    </div>
  )
}

/** Striped placeholder block for loading states. */
export function GGSkeleton({
  width = '100%',
  height = 14,
  className,
}: {
  width?: number | string
  height?: number
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn('block border-2 border-[var(--gg-rule)]', className)}
      style={{
        width,
        height,
        background:
          'repeating-linear-gradient(90deg, var(--gg-track) 0 10px, var(--gg-paper) 10px 20px)',
        animation: 'ggpulse 1.6s ease-in-out infinite',
      }}
    />
  )
}

/** Icon + Palamecia numeral + micro-caption. The home stat tile. */
export function GGStat({
  icon,
  value,
  label,
  valueClassName,
  className,
}: {
  icon?: React.ReactNode
  value: React.ReactNode
  label: string
  valueClassName?: string
  className?: string
}) {
  return (
    <span className={cn('flex items-center gap-3', className)}>
      {icon}
      <span className="min-w-0">
        <GGNum className={cn('block text-[21px] text-[var(--gg-ink)]', valueClassName)}>{value}</GGNum>
        <GGMeta className="mt-[3px]">{label}</GGMeta>
      </span>
    </span>
  )
}
