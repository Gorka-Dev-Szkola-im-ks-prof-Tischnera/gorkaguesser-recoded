import { cn } from '@/lib/utils'

/** Zupiter headline with the hard purple/yellow drop shadow. */
export function GGHeading({
  level = 2,
  className,
  children,
  ...rest
}: { level?: 1 | 2 | 3 } & React.HTMLAttributes<HTMLHeadingElement>) {
  const Tag = (`h${level}` as unknown) as React.ElementType
  return (
    <Tag
      className={cn(
        'font-display uppercase leading-[1.02] tracking-[1px] text-[var(--gg-ink)]',
        level === 1 && 'text-[clamp(2.25rem,5.4vw,3.875rem)]',
        level === 2 && 'text-[clamp(1.6rem,4vw,2.5rem)]',
        level === 3 && 'text-[clamp(1.25rem,2.6vw,1.75rem)]',
        className,
      )}
      style={{ textShadow: '4px 4px 0 var(--gg-numshadow)' }}
      {...rest}
    >
      {children}
    </Tag>
  )
}

/** Space Mono micro-label — the caption under every stat and section. */
export function GGMeta({ className, children, ...rest }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={cn('gg-meta block', className)} {...rest}>
      {children}
    </span>
  )
}

/** Palamecia numeral — every score, count and currency value. */
export function GGNum({ className, children, ...rest }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={cn('font-num leading-none tabular-nums', className)} {...rest}>
      {children}
    </span>
  )
}

/** Numbered section header with the dashed tape rule running off to the right. */
export function GGSectionHeading({
  index,
  title,
  hint,
  className,
}: {
  index?: string
  title: string
  hint?: string
  className?: string
}) {
  return (
    <div className={cn('mb-5 flex flex-wrap items-center gap-3', className)}>
      {index && (
        <span className="flex h-11 w-11 flex-none items-center justify-center rounded-[4px] border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] font-num text-lg text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)] -rotate-2">
          {index}
        </span>
      )}
      <GGHeading level={2} className="m-0">
        {title}
      </GGHeading>
      {hint && <GGMeta className="inline">{hint}</GGMeta>}
      <span
        className="h-1 min-w-10 flex-1"
        style={{
          background:
            'repeating-linear-gradient(90deg, var(--gg-yellow) 0 16px, transparent 16px 26px)',
        }}
      />
    </div>
  )
}
