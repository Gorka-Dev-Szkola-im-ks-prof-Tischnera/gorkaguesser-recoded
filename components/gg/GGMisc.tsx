import { cn } from '@/lib/utils'
import { GGMeta } from './GGText'
import { GGSurface } from './GGSurface'

/** Scrolling tape strip. Duplicates its content so the loop is seamless. */
export function GGMarquee({
  children,
  speed = 16,
  className,
}: {
  children: React.ReactNode
  speed?: number
  className?: string
}) {
  return (
    <div className={cn('overflow-hidden border-y-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)]', className)}>
      <div className="flex w-max" style={{ animation: `ggmarq ${speed}s linear infinite` }}>
        <span className="whitespace-nowrap py-2.5 font-ui text-[17px] font-bold uppercase tracking-[1px] text-[#141118]">
          {children}
        </span>
        <span
          aria-hidden
          className="whitespace-nowrap py-2.5 font-ui text-[17px] font-bold uppercase tracking-[1px] text-[#141118]"
        >
          {children}
        </span>
      </div>
    </div>
  )
}

/** Dashed tape rule between list rows. */
export function GGDivider({ className }: { className?: string }) {
  return <hr className={cn('border-0 border-b-2 border-dashed border-[var(--gg-rule)]', className)} />
}

/** Empty state — handwritten line over a micro-caption. */
export function GGEmptyState({
  icon,
  title,
  hint,
  action,
  className,
}: {
  icon?: React.ReactNode
  title: string
  hint?: string
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center gap-2 px-4 py-8 text-center', className)}>
      {icon}
      <span className="font-hand text-[22px] text-[var(--gg-muted)]">{title}</span>
      {hint && <GGMeta>{hint}</GGMeta>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

/**
 * Reserved ad slot, framed as a sketch panel so the layout never shifts when
 * the ad fails to fill.
 */
export function GGAdFrame({
  size,
  className,
  children,
}: {
  size: string
  className?: string
  children?: React.ReactNode
}) {
  return (
    <GGSurface
      variant="sketch"
      className={cn('flex min-h-28 flex-col items-center justify-center gap-2', className)}
    >
      <span className="absolute -top-3 left-3 -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-0.5 font-mono text-[11px] font-bold tracking-[3px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
        REKLAMA
      </span>
      {children ?? (
        <>
          <GGMeta>SLOT ADSENSE · {size}</GGMeta>
          <span className="font-ui text-[11px] text-[var(--gg-meta)]">
            zarezerwowane miejsce, układ się nie przesuwa
          </span>
        </>
      )}
    </GGSurface>
  )
}
