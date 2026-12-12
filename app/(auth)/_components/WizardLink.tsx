import { ggIcon } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'

/**
 * "Pierwszy raz? Pokaż krok po kroku": the link to GorkaAPI's /pomoc wizard,
 * under the school-login button on /login and /register.
 *
 * A quiet second line rather than a second big button, so the school login
 * stays the one obvious thing to press. Opens in a new tab: the wizard ends
 * with an account on GorkaAPI, and the player comes back to this tab to press
 * "Zaloguj szkolnym kontem". The caller renders nothing when `href` is null
 * (no GORKAAPI_ISSUER on this deploy).
 */
export function WizardLink({
  href,
  label = 'Pierwszy raz? Pokaż krok po kroku',
  className,
}: {
  href: string
  label?: string
  className?: string
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'group flex min-h-11 items-center justify-center gap-2.5 self-center px-2 no-underline',
        className,
      )}
    >
      <span
        aria-hidden
        className="flex h-8 w-8 flex-none -rotate-6 items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] font-display text-[17px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)] transition-[rotate] duration-150 group-hover:rotate-6"
      >
        ?
      </span>
      <span className="font-ui text-[15px] font-bold text-[var(--gg-ink)] underline decoration-[var(--gg-pink)] decoration-wavy underline-offset-4 group-hover:text-[var(--gg-pink)]">
        {label}
      </span>
      <span className="sr-only"> (pomoc GorkaAPI, otworzy się w nowej karcie)</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={ggIcon('ui', 'arrow-right')}
        alt=""
        aria-hidden
        draggable={false}
        className="w-4 flex-none opacity-70"
      />
    </a>
  )
}
