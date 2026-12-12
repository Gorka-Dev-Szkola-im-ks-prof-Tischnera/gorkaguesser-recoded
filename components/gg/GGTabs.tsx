import { cn } from '@/lib/utils'

/**
 * The design's selector voice: the chosen option is a solid colour block with
 * a hard edge and halo, sitting a degree off square; the rest are dashed
 * outlines that only pick up colour on hover. Used for category filters,
 * round/time pickers, admin sections and quest tabs alike.
 */

export type GGTabTone = 'yellow' | 'lime' | 'pink' | 'cyan' | 'purple'

const ACTIVE: Record<GGTabTone, string> = {
  yellow: 'bg-[var(--gg-yellow)] text-[#141118]',
  lime: 'bg-[var(--gg-lime)] text-[#141118]',
  pink: 'bg-[var(--gg-pink)] text-white',
  cyan: 'bg-[var(--gg-cyan)] text-[#141118]',
  purple: 'bg-[var(--gg-purple)] text-white',
}

export function ggTabClass(active: boolean, tone: GGTabTone = 'yellow', size: 'sm' | 'md' = 'md') {
  return cn(
    'inline-flex cursor-pointer items-center gap-2 whitespace-nowrap transition-all duration-150',
    size === 'sm'
      ? 'min-h-11 px-2.5 py-1.5 font-mono text-[11px] font-bold tracking-[1px] uppercase sm:min-h-9'
      : 'px-[18px] py-[9px] font-display text-sm tracking-[1px] uppercase',
    active
      ? cn(
          'border-[3px] border-[var(--gg-edge)] -rotate-1',
          'shadow-[0_0_0_2px_var(--gg-halo),4px_4px_0_var(--gg-edge)]',
          ACTIVE[tone],
        )
      : cn(
          'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-ink)]',
          'hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]',
        ),
  )
}

export interface GGTabItem<T extends string = string> {
  key: T
  label: React.ReactNode
  /** Small count or hint shown after the label. */
  badge?: React.ReactNode
}

export function GGTabs<T extends string>({
  items,
  value,
  onChange,
  tone = 'yellow',
  size = 'md',
  className,
}: {
  items: readonly GGTabItem<T>[]
  value: T
  onChange: (key: T) => void
  tone?: GGTabTone
  size?: 'sm' | 'md'
  className?: string
}) {
  return (
    <div className={cn('flex flex-wrap gap-2', className)} role="tablist">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="tab"
          aria-selected={value === item.key}
          onClick={() => onChange(item.key)}
          className={ggTabClass(value === item.key, tone, size)}
        >
          {item.label}
          {item.badge != null && (
            <span className="font-mono text-[11px] opacity-70">{item.badge}</span>
          )}
        </button>
      ))}
    </div>
  )
}
