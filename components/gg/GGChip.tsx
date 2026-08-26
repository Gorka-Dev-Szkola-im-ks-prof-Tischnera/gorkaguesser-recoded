import { cn } from '@/lib/utils'

const TONE = {
  yellow: 'bg-[var(--gg-yellow)] text-[#141118]',
  pink: 'bg-[var(--gg-pink)] text-white',
  lime: 'bg-[var(--gg-lime)] text-[#141118]',
  purple: 'bg-[var(--gg-purple)] text-white',
  cyan: 'bg-[var(--gg-cyan)] text-[#141118]',
  cream: 'bg-[var(--gg-halo)] text-[#141118]',
  ink: 'bg-[var(--gg-deep)] text-white',
} as const

export type GGChipTone = keyof typeof TONE

export interface GGChipProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: GGChipTone
  tilt?: boolean
  as?: React.ElementType
}

/** Space Mono micro-chip on a hard-bordered colour block. */
export function GGChip({
  tone = 'yellow',
  tilt = false,
  as: Tag = 'span',
  className,
  children,
  ...rest
}: GGChipProps) {
  return (
    <Tag
      className={cn(
        'inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] px-3 py-1',
        'font-mono text-[10px] font-bold uppercase tracking-[1.5px]',
        'shadow-[2px_2px_0_var(--gg-shadow)]',
        TONE[tone],
        tilt && '-rotate-[1.5deg]',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}
