'use client'

import { useId } from 'react'
import { cn } from '@/lib/utils'

/**
 * A chunky toggle row and the panel it opens: "Mam stare konto GórkaGuesser"
 * over the password form, "Nie mam szkolnego maila" over the classic sign-up.
 *
 * Controlled, so the page can open it from elsewhere (the email_taken help
 * opens the password form and the player lands right on the username field).
 * The panel slides open with the 0fr → 1fr grid trick in auth.css and is
 * `inert` while closed, so nothing inside it can be tabbed to or read out.
 */
export function AuthDisclosure({
  open,
  onOpenChange,
  title,
  icon,
  className,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: React.ReactNode
  icon?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  const panelId = useId()
  return (
    <div className={cn('flex flex-col', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenChange(!open)}
        className={cn(
          'flex min-h-[52px] w-full cursor-pointer items-center gap-3 rounded-[4px] px-4 py-2.5 text-left',
          'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] font-ui text-[15px] font-bold text-[var(--gg-ink)]',
          'shadow-[3px_4px_0_var(--gg-shadow)] transition-colors duration-150',
          'hover:bg-[var(--gg-track)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--gg-pink)]',
        )}
      >
        {icon}
        <span className="flex-1">{title}</span>
        <span
          aria-hidden
          className="gg-auth-chevron flex h-7 w-7 flex-none items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] font-mono text-[13px] font-bold text-[#141118]"
        >
          ▾
        </span>
      </button>
      <div className="gg-auth-reveal" data-open={open ? '' : undefined}>
        <div id={panelId} inert={!open}>
          <div className="pt-4">{children}</div>
        </div>
      </div>
    </div>
  )
}
