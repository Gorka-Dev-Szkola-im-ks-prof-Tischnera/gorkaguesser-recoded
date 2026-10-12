import { cn } from '@/lib/utils'
import { ggArt } from '@/lib/ggAssets'

export type GGButtonVariant = 'solid' | 'spray' | 'chrome' | 'clay' | 'ghost' | 'quiet'
export type GGButtonSize = 'sm' | 'md' | 'lg'

const SIZE: Record<GGButtonSize, string> = {
  sm: 'px-4 py-2 text-[13px]',
  md: 'px-6 py-3 text-base',
  lg: 'px-7 py-3.5 text-lg',
}

/**
 * The design's five button voices.
 *
 * `solid`  — the loud pink primary, hard shadow, tilted.
 * `spray`  — dashed outline over a spray-splotch underlay (secondary CTA).
 * `chrome` — Y2K chrome pill; hover sweeps the hue.
 * `clay`   — soft lime claymorphic button for uploads/confirmations.
 * `ghost`  — dashed underline, no chrome.
 * `quiet`  — flat bordered card button for dense toolbars.
 */
export interface GGButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: GGButtonVariant
  size?: GGButtonSize
  as?: React.ElementType
  href?: string
  /** Passed through to the anchor when `href` is set. */
  download?: boolean | string
}

export function GGButton({
  variant = 'solid',
  size = 'md',
  as,
  className,
  children,
  ...rest
}: GGButtonProps) {
  const Tag: React.ElementType = as ?? (rest.href ? 'a' : 'button')
  const splotch = ggArt('splotchMagenta')

  const base = cn(
    'relative inline-flex items-center justify-center gap-2 no-underline',
    'cursor-pointer select-none transition-[transform,box-shadow,filter] duration-150',
    // `gg-press` is a 120 ms squash on :active. It animates the `scale`
    // property, which is independent of `transform` in Tailwind v4, so it
    // stacks on top of each variant's hover/active translate rather than
    // fighting it.
    'gg-press',
    'disabled:cursor-not-allowed disabled:opacity-50',
    SIZE[size],
  )

  if (variant === 'chrome') {
    return (
      <Tag className={cn(base, 'gg-chrome font-display tracking-[2px] uppercase', className)} {...rest}>
        {children}
      </Tag>
    )
  }

  if (variant === 'clay') {
    return (
      <Tag
        className={cn(
          base,
          'rounded-[20px] border-0 bg-[var(--gg-lime)] font-ui font-bold uppercase tracking-[1px] text-[var(--gg-lime-ink)]',
          'shadow-[inset_-6px_-9px_14px_rgb(30_60_0_/_0.3),inset_6px_9px_14px_rgb(255_255_255_/_0.65),7px_10px_18px_rgb(20_17_24_/_0.22)]',
          'hover:-translate-y-0.5 active:scale-[0.96]',
          className,
        )}
        {...rest}
      >
        {children}
      </Tag>
    )
  }

  if (variant === 'ghost') {
    return (
      <Tag
        className={cn(
          base,
          'border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2',
          'font-ui font-bold uppercase tracking-[0.5px] text-[var(--gg-muted)]',
          'hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]',
          className,
        )}
        {...rest}
      >
        {children}
      </Tag>
    )
  }

  if (variant === 'quiet') {
    return (
      <Tag
        className={cn(
          base,
          'gg-surface-flat font-ui font-bold uppercase tracking-[0.5px] text-[var(--gg-ink)]',
          'hover:-translate-y-[3px]',
          className,
        )}
        {...rest}
      >
        {children}
      </Tag>
    )
  }

  if (variant === 'spray') {
    return (
      <Tag
        className={cn(
          base,
          'overflow-hidden rounded-[4px] border-[3px] border-dashed border-white/85',
          'bg-[#1B1524] font-display uppercase tracking-[1.5px] text-white',
          'shadow-[6px_8px_0_var(--gg-shadow)]',
          'hover:translate-x-[-2px] hover:translate-y-[-3px] active:translate-x-[2px] active:translate-y-[3px]',
          className,
        )}
        {...rest}
      >
        {splotch && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={splotch}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute inset-y-[-30%] inset-x-[-10%] w-[120%] opacity-90"
          />
        )}
        <span className="relative" style={{ textShadow: '2px 2px 0 #0D0A12' }}>
          {children}
        </span>
      </Tag>
    )
  }

  return (
    <Tag
      className={cn(
        base,
        'rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)]',
        'font-display uppercase tracking-[1.5px] text-white',
        '-rotate-[1.2deg]',
        'shadow-[0_0_0_3px_var(--gg-halo),6px_8px_0_var(--gg-shadow)]',
        'hover:shadow-[0_0_0_3px_var(--gg-halo),9px_12px_0_var(--gg-shadow)]',
        'hover:-translate-x-0.5 hover:-translate-y-[3px]',
        'active:translate-x-[3px] active:translate-y-1 active:shadow-[0_0_0_3px_var(--gg-halo),1px_2px_0_var(--gg-shadow)]',
        className,
      )}
      style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
      {...rest}
    >
      {children}
    </Tag>
  )
}
