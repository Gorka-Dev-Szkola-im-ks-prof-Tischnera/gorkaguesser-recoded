import { cn } from '@/lib/utils'

export type GGTilt = 'none' | 'l' | 'r' | 'l2' | 'r2'

const TILT: Record<GGTilt, string> = {
  none: '',
  l: '-rotate-[0.7deg]',
  r: 'rotate-[0.5deg]',
  l2: '-rotate-[2deg]',
  r2: 'rotate-[1.5deg]',
}

export interface GGSurfaceProps extends React.HTMLAttributes<HTMLElement> {
  /** `flat` drops the halo ring for dense/nested surfaces. */
  variant?: 'default' | 'flat' | 'deep' | 'sketch'
  tilt?: GGTilt
  /** Adds the hover/active offset-shadow motion. */
  interactive?: boolean
  /** Render as a different element — `Link` and `a` are the common cases. */
  as?: React.ElementType
  href?: string
}

/**
 * The signature card: hard black edge, cream halo ring, hard offset shadow,
 * a degree or two off square. Every panel and tile in the design is this.
 */
export function GGSurface({
  variant = 'default',
  tilt = 'none',
  interactive = false,
  as: Tag = 'div',
  className,
  children,
  ...rest
}: GGSurfaceProps) {
  return (
    <Tag
      className={cn(
        'relative',
        variant === 'default' && 'gg-surface',
        variant === 'flat' && 'gg-surface-flat',
        variant === 'deep' &&
          'rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]',
        variant === 'sketch' &&
          'gg-graph rounded-[4px] border-[3px] border-dashed border-[var(--gg-sketch)]',
        TILT[tilt],
        interactive && 'gg-lift',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}
