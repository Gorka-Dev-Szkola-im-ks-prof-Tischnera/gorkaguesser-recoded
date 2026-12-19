import Link from 'next/link'
import { ggArt, ggIcon, type GGArtKey } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'

/* ── Auth screen furniture ────────────────────────────────────────────────
   The pieces every account screen is built from: a big sticker card taped to
   the wall, a Zupiter heading with a hard colour shadow, numbered step
   stickers, chunky buttons and a dashed "ALBO" rule.

   Phones first. Every control here is at least 44 px tall, every label at
   least 11 px, and the text inputs use a 16 px font so iOS does not zoom the
   page when one is focused.

   Server-safe: no hooks, no 'use client'. The interactive pieces (the
   disclosure) live in AuthDisclosure.tsx. Motion classes are in ../auth.css.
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

/**
 * The auth panel: hard edge, cream halo, deep offset shadow, off square, two
 * strips of tape holding it to the wall and a blob peeking over its shoulder.
 * It lands with `gg-auth-slap` (auth.css).
 *
 * Nothing `position: fixed` may live inside it: the tilt and the landing
 * animation make the card the containing block for fixed descendants.
 */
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
        'gg-auth-card relative w-full rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)]',
        'shadow-[0_0_0_4px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.55)]',
        tilt,
        className,
      )}
    >
      <span aria-hidden className="gg-auth-card-tape" data-side="left" />
      <span aria-hidden className="gg-auth-card-tape" data-side="right" />
      {label && (
        <span
          className="gg-auth-tape absolute -top-4 left-[22px] z-10"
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
            'pointer-events-none absolute z-10 select-none',
            blobClassName ?? '-top-12 right-2 w-[72px] sm:-top-14 sm:w-24',
          )}
          style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.4))' }}
        />
      )}
      <div className={cn('flex flex-col gap-4 px-4 pb-6 pt-8 sm:px-6', bodyClassName)}>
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
        'm-0 font-display text-[28px] uppercase leading-[1.02] tracking-[1px] text-[var(--gg-ink)] sm:text-[32px]',
        className,
      )}
      style={{ textShadow: `3px 3px 0 ${AUTH_TONE[tone].bg}` }}
    >
      {children}
    </Tag>
  )
}

/** A smaller heading inside a card section. */
export function AuthSubheading({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <h2
      className={cn(
        'm-0 font-display text-[17px] uppercase leading-tight tracking-[1px] text-[var(--gg-ink)]',
        className,
      )}
    >
      {children}
    </h2>
  )
}

/** Dashed rule with a micro-caps word cut into the middle. */
export function AuthDivider({ label = 'ALBO' }: { label?: string }) {
  const dash = 'repeating-linear-gradient(90deg,var(--gg-sketch) 0 8px,transparent 8px 14px)'
  return (
    <div className="flex items-center gap-2.5" role="presentation">
      <span aria-hidden className="h-[3px] flex-1" style={{ background: dash }} />
      <span className="font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">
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
        'flex items-start gap-2.5 -rotate-[0.6deg] border-[3px] border-[var(--gg-edge)] px-3 py-3',
        'shadow-[3px_3px_0_var(--gg-shadow)]',
        className,
      )}
      style={{ background: t.bg, color: t.ink }}
      {...rest}
    >
      {icon}
      <div className="min-w-0 flex-1 font-ui text-[14px] font-bold leading-[1.4]">{children}</div>
    </div>
  )
}

const SUBMIT = cn(
  'flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] no-underline',
  'border-[3px] border-[var(--gg-edge)] px-4 py-3',
  'font-display text-[18px] uppercase leading-none tracking-[1.5px] sm:text-[19px]',
  'shadow-[0_0_0_3px_var(--gg-halo),5px_7px_0_var(--gg-edge)]',
  'transition-[translate,box-shadow] duration-150',
  'enabled:hover:-translate-x-0.5 enabled:hover:-translate-y-[3px]',
  'enabled:hover:shadow-[0_0_0_3px_var(--gg-halo),8px_10px_0_var(--gg-edge)]',
  'enabled:active:translate-x-[3px] enabled:active:translate-y-1',
  'enabled:active:shadow-[0_0_0_3px_var(--gg-halo),1px_2px_0_var(--gg-edge)]',
  'disabled:cursor-not-allowed disabled:opacity-60',
)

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
      className={cn(SUBMIT, className)}
      style={{ background: t.bg, color: t.ink, textShadow: t.shadow, ...style }}
      {...rest}
    >
      {children}
    </button>
  )
}

/**
 * A chunky secondary action that navigates: the guest button, "Wróć do
 * logowania", the wizard link. Card-coloured with a dashed edge, so it is
 * clearly the second choice next to an `AuthSubmit` or the GorkaAPI button.
 *
 * `external` opens in a new tab and says so to screen readers.
 */
export function AuthLinkButton({
  href,
  external,
  icon,
  className,
  children,
}: {
  href: string
  external?: boolean
  icon?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  const classes = cn(
    'flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-[4px] px-4 py-2.5 no-underline',
    'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)]',
    'font-ui text-[15px] font-bold text-[var(--gg-ink)]',
    'shadow-[3px_4px_0_var(--gg-shadow)] transition-[translate,border-color] duration-150',
    'hover:-translate-y-0.5 hover:border-solid hover:border-[var(--gg-pink)]',
    'focus-visible:border-solid focus-visible:border-[var(--gg-pink)]',
    className,
  )
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
        {icon}
        <span>
          {children}
          <span className="sr-only"> (otworzy się w nowej karcie)</span>
        </span>
        <span aria-hidden className="font-mono text-[13px] text-[var(--gg-meta)]">
          ↗
        </span>
      </a>
    )
  }
  return (
    <Link href={href} className={classes}>
      {icon}
      <span>{children}</span>
    </Link>
  )
}

/** A text link with a 44 px tall hit area: "Nie pamiętam hasła", "Zaloguj się". */
export function AuthInlineLink({
  href,
  className,
  children,
}: {
  href: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex min-h-11 items-center font-ui text-[14px] font-bold text-[var(--gg-link)]',
        'underline decoration-wavy underline-offset-4 hover:text-[var(--gg-pink)]',
        className,
      )}
    >
      {children}
    </Link>
  )
}

/** Micro-chip that sits inside a field showing how much room is left. */
export function AuthCountChip({ over, children }: { over: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'border-2 border-[var(--gg-edge)] px-1.5 py-px font-mono text-[11px] font-bold tracking-[0.5px]',
        over ? 'bg-[var(--gg-pink)] text-white' : 'bg-[var(--gg-track)] text-[var(--gg-meta)]',
      )}
    >
      {children}
    </span>
  )
}

/** Body copy inside a card: the UI face (font-ui), muted. */
export function AuthText({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <p className={cn('m-0 font-ui text-[15px] leading-[1.5] text-[var(--gg-muted)]', className)}>
      {children}
    </p>
  )
}

/** "Nie masz konta? …" footer line. */
export function AuthSwitch({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-center gap-x-1.5 text-center font-ui text-[14px] text-[var(--gg-muted)]',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** Field label: mono micro-caps, but 12 px so it reads on a phone. */
export function AuthLabel({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'font-mono text-[12px] font-bold uppercase tracking-[1.5px] text-[var(--gg-meta)]',
        className,
      )}
    >
      {children}
    </span>
  )
}

export interface AuthFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** A plain prop in React 19; forwarded to the <input>. */
  ref?: React.Ref<HTMLInputElement>
  label: React.ReactNode
  /** Shown in pink under the control. */
  error?: React.ReactNode
  hint?: React.ReactNode
  /** Inside the field on the right: a reveal toggle, a counter chip. */
  trailing?: React.ReactNode
  /** Inside the field on the left: the `@` on a tag input. */
  leading?: React.ReactNode
  wrapperClassName?: string
}

/**
 * A drawn text field: dashed sketch edge that hardens to solid pink on focus.
 * 52 px tall with a 16 px font (iOS zooms on anything smaller). The hint and
 * the error are tied to the input with `aria-describedby`.
 */
export function AuthField({
  label,
  error,
  hint,
  trailing,
  leading,
  className,
  wrapperClassName,
  id,
  ...rest
}: AuthFieldProps) {
  const noteId = id && (error || hint) ? `${id}-note` : undefined
  return (
    <label className={cn('flex flex-col gap-1.5', wrapperClassName)} htmlFor={id}>
      <AuthLabel>{label}</AuthLabel>
      <span className="relative flex items-center">
        {leading && (
          <span className="pointer-events-none absolute left-[14px] font-mono text-[16px] font-bold text-[var(--gg-meta)]">
            {leading}
          </span>
        )}
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={noteId}
          className={cn(
            'min-h-[52px] w-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)]',
            'px-[14px] py-3 font-ui text-[16px] text-[var(--gg-ink)] outline-none',
            'placeholder:text-[var(--gg-meta)]',
            'transition-[border-color,box-shadow] duration-150',
            'focus:border-solid focus:border-[var(--gg-pink)] focus:shadow-[0_0_0_3px_rgb(255_61_154_/_0.25)]',
            'disabled:opacity-60',
            leading && 'pl-[34px]',
            trailing && 'pr-[92px]',
            error && 'border-solid border-[var(--gg-pink)]',
            className,
          )}
          {...rest}
        />
        {trailing && <span className="absolute right-1.5 flex items-center">{trailing}</span>}
      </span>
      {error ? (
        <span id={noteId} className="font-ui text-[13px] font-bold text-[var(--gg-pink)]">
          {error}
        </span>
      ) : (
        hint && (
          <span id={noteId} className="font-ui text-[13px] text-[var(--gg-meta)]">
            {hint}
          </span>
        )
      )}
    </label>
  )
}

/** The eye button inside a password field: 44 px square. */
export function AuthRevealButton({
  shown,
  onToggle,
}: {
  shown: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={shown ? 'Ukryj hasło' : 'Pokaż hasło'}
      aria-pressed={shown}
      className="flex h-11 w-11 cursor-pointer items-center justify-center border-0 bg-transparent p-0"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={ggIcon('object', 'sunglasses')}
        alt=""
        aria-hidden
        draggable={false}
        className={cn('w-6', shown ? 'opacity-100' : 'opacity-55')}
      />
    </button>
  )
}

export interface AuthStep {
  title: React.ReactNode
  body?: React.ReactNode
}

const STEP_TONES: AuthTone[] = ['pink', 'yellow', 'lime', 'cyan', 'purple']

/**
 * Numbered step stickers: what will happen, in order, before the player
 * presses the button. Each sticker pops in after the card lands.
 */
export function AuthSteps({ steps, className }: { steps: AuthStep[]; className?: string }) {
  return (
    <ol className={cn('m-0 flex list-none flex-col gap-3 p-0', className)}>
      {steps.map((step, i) => {
        const tone = AUTH_TONE[STEP_TONES[i % STEP_TONES.length]]
        return (
          <li
            key={i}
            className="gg-auth-pop flex items-start gap-3"
            style={{ ['--i' as string]: i }}
          >
            <span
              aria-hidden
              className="flex h-10 w-10 flex-none items-center justify-center border-[3px] border-[var(--gg-edge)] font-num text-[21px] shadow-[3px_3px_0_var(--gg-shadow)]"
              style={{
                background: tone.bg,
                color: tone.ink,
                rotate: i % 2 === 0 ? '-5deg' : '4deg',
              }}
            >
              {i + 1}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5 pt-0.5">
              <span className="sr-only">Krok {i + 1}: </span>
              <span className="font-ui text-[15px] font-bold leading-snug text-[var(--gg-ink)]">
                {step.title}
              </span>
              {step.body && (
                <span className="font-ui text-[13px] leading-snug text-[var(--gg-muted)]">
                  {step.body}
                </span>
              )}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** "Regulamin · Prywatność · Kontakt" under a card, on the wall. */
export function AuthLegalLinks({ className }: { className?: string }) {
  const link =
    'inline-flex min-h-11 items-center px-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-white/80 no-underline hover:text-[var(--gg-yellow)]'
  return (
    <nav aria-label="Informacje" className={cn('flex flex-wrap justify-center', className)}>
      <Link href="/regulamin" className={link}>
        Regulamin
      </Link>
      <Link href="/privacy" className={link}>
        Prywatność
      </Link>
      <Link href="/contact?kategoria=konto" className={link}>
        Pomoc z kontem
      </Link>
    </nav>
  )
}
