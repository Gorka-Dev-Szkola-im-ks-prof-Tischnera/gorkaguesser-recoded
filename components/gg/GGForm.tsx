import { cn } from '@/lib/utils'

/**
 * Form controls in the design are drawn, not moulded: a dashed sketch border
 * that hardens to a solid pink edge on focus. Labels sit above in Space Mono
 * micro-caps.
 */

const FIELD = cn(
  'w-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)]',
  'px-[14px] py-3 text-[var(--gg-ink)] outline-none',
  'placeholder:text-[var(--gg-meta)]',
  'transition-[border-color,box-shadow] duration-150',
  'focus:border-solid focus:border-[var(--gg-pink)]',
  'focus:shadow-[0_0_0_3px_rgb(255_61_154_/_0.25)]',
  'disabled:opacity-60',
)

export function GGLabel({ className, children, ...rest }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]',
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  )
}

export interface GGFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: React.ReactNode
  /** Shown in pink under the control. */
  error?: React.ReactNode
  hint?: React.ReactNode
  /** Rendered inside the field on the right — a reveal toggle, an availability chip. */
  trailing?: React.ReactNode
  /** Rendered inside the field on the left — the `@` on a tag input. */
  leading?: React.ReactNode
  wrapperClassName?: string
}

export function GGField({
  label,
  error,
  hint,
  trailing,
  leading,
  className,
  wrapperClassName,
  ...rest
}: GGFieldProps) {
  return (
    <label className={cn('flex flex-col gap-1.5', wrapperClassName)}>
      {label && <GGLabel>{label}</GGLabel>}
      <span className="relative flex items-center">
        {leading && (
          <span className="pointer-events-none absolute left-[14px] font-mono text-[13px] font-bold text-[var(--gg-meta)]">
            {leading}
          </span>
        )}
        <input
          className={cn(
            FIELD,
            'font-mono text-[13px]',
            leading && 'pl-[30px]',
            trailing && 'pr-[92px]',
            error && 'border-solid border-[var(--gg-pink)]',
            className,
          )}
          {...rest}
        />
        {trailing && <span className="absolute right-2.5 flex items-center">{trailing}</span>}
      </span>
      {error ? (
        <span className="font-ui text-[12px] font-bold text-[var(--gg-pink)]">{error}</span>
      ) : (
        hint && <span className="font-ui text-[12px] text-[var(--gg-meta)]">{hint}</span>
      )}
    </label>
  )
}

export function GGTextarea({
  label,
  error,
  hint,
  className,
  wrapperClassName,
  ...rest
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: React.ReactNode
  error?: React.ReactNode
  hint?: React.ReactNode
  wrapperClassName?: string
}) {
  return (
    <label className={cn('flex flex-col gap-1.5', wrapperClassName)}>
      {label && <GGLabel>{label}</GGLabel>}
      <textarea
        className={cn(
          FIELD,
          'resize-y font-ui text-sm',
          error && 'border-solid border-[var(--gg-pink)]',
          className,
        )}
        {...rest}
      />
      {error ? (
        <span className="font-ui text-[12px] font-bold text-[var(--gg-pink)]">{error}</span>
      ) : (
        hint && <span className="font-ui text-[12px] text-[var(--gg-meta)]">{hint}</span>
      )}
    </label>
  )
}

/** Hard square checkbox — a solid lime block when ticked, hollow when not. */
export function GGCheckbox({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label?: React.ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn('flex cursor-pointer items-start gap-2.5 border-0 bg-transparent p-0 text-left', className)}
    >
      <span
        aria-hidden
        className={cn(
          'mt-px h-[17px] w-[17px] flex-none border-[3px] shadow-[2px_2px_0_var(--gg-shadow)]',
          'transition-[background-color] duration-100',
          checked
            ? 'border-[var(--gg-edge)] bg-[var(--gg-lime)]'
            : 'border-[var(--gg-sketch)] bg-transparent',
        )}
      />
      {label && (
        <span className="font-ui text-[12px] leading-[1.45] text-[var(--gg-muted)]">{label}</span>
      )}
    </button>
  )
}

/**
 * Password strength: four hard-bordered segments that fill from pink through
 * orange and yellow to lime, with the verdict spelled out beside them.
 */
export function GGStrengthMeter({ score, className }: { score: number; className?: string }) {
  const s = Math.max(0, Math.min(4, Math.trunc(score)))
  const colours = ['var(--gg-pink)', 'var(--gg-orange)', 'var(--gg-yellow)', 'var(--gg-lime)']
  const labels = ['BRAK', 'SŁABE', 'ŚREDNIE', 'DOBRE', 'SILNE']
  const tint = s === 0 ? 'var(--gg-meta)' : colours[Math.min(s - 1, 3)]
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <span className="flex flex-1 gap-1">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="h-[9px] flex-1 border-2 border-[var(--gg-edge)]"
            style={{ background: s > i ? tint : 'var(--gg-track)' }}
          />
        ))}
      </span>
      <span
        className="flex-none font-mono text-[11px] font-bold tracking-[1px]"
        style={{ color: tint }}
      >
        {labels[s]}
      </span>
    </div>
  )
}
