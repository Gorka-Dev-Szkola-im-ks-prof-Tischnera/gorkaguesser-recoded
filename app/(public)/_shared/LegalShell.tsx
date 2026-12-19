import Link from 'next/link'
import { ggIcon } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'
import { LegalToc } from './LegalToc'

/* eslint-disable @next/next/no-img-element -- design art is served straight
   from /public at a fixed size; the optimiser adds a request for no benefit. */

export interface LegalSection {
  id: string
  title: string
  content: React.ReactNode
}

/** UI-face (font-ui) body copy inside a legal section. */
export function LegalP({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn('m-0 font-ui text-[14px] leading-[1.6] text-[var(--gg-muted)]', className)} style={{ textWrap: 'pretty' }}>
      {children}
    </p>
  )
}

/** Hard little colour blocks instead of round bullets. */
export function LegalList({ children, className }: { children: React.ReactNode; className?: string }) {
  return <ul className={cn('m-0 flex list-none flex-col gap-2 p-0', className)}>{children}</ul>
}

export function LegalItem({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 font-ui text-[14px] leading-[1.6] text-[var(--gg-muted)]">
      <span
        aria-hidden
        className="mt-[7px] h-[8px] w-[8px] flex-none border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)]"
      />
      <span className="min-w-0">{children}</span>
    </li>
  )
}

/** Inline emphasis: lifts a term out of the muted body copy. */
export function LegalTerm({ children }: { children: React.ReactNode }) {
  return <strong className="font-bold text-[var(--gg-ink)]">{children}</strong>
}

/** The yellow warning bar that closes every legal page in the design. */
export function LegalWarning({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex rotate-[0.4deg] items-center gap-3.5 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-4 py-3.5 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]">
      <img
        src={ggIcon('ui', 'bubble-alert')}
        alt=""
        aria-hidden
        draggable={false}
        width={34}
        height={34}
        className="w-[34px] flex-none select-none"
      />
      <span className="font-ui text-[14px] font-bold text-[#141118]">{children}</span>
    </div>
  )
}

/**
 * "Co się zmieniło": the revision notes under the intro, as a patch-notes
 * sticker. A native <details>, open by default: readable without JavaScript
 * and by a crawler, and one tap folds it away on a phone so the sections move
 * up. The summary row is the 44 px target.
 */
function LegalChanges({ items }: { items: readonly string[] }) {
  return (
    <details
      open
      className="group mb-7 -rotate-[0.3deg] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3.5 py-2 text-[#141118] group-not-open:border-b-0 [&::-webkit-details-marker]:hidden">
        <span className="font-display text-[16px] uppercase tracking-[1px]">Co się zmieniło</span>
        <span className="font-mono text-[11px] font-bold uppercase tracking-[1px]">
          {items.length} {items.length === 1 ? 'zmiana' : items.length < 5 ? 'zmiany' : 'zmian'}
        </span>
        <span aria-hidden className="ml-auto font-mono text-[14px] font-bold group-open:rotate-180">
          ▾
        </span>
      </summary>
      <ul className="m-0 flex list-none flex-col gap-2 px-4 py-3.5">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2.5 font-ui text-[14px] leading-[1.55] text-[var(--gg-ink)]">
            <span aria-hidden className="mt-[3px] flex-none font-mono text-[12px] font-bold text-[var(--gg-pink)]">
              +
            </span>
            <span className="min-w-0">{item}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

/**
 * The legal-page chassis: title art, the sticky dashed table of contents and
 * the numbered, tilted section cards. Shared by /regulamin, /privacy, /cookies
 * and /dostepnosc so the pages stay one document family, and by the guides
 * (/jak-grac, /tryby, /faq, /o-nas), which read the same way and carry no
 * revision date.
 *
 * A server component: the sections are plain HTML in the response, which is
 * what a crawler and a reader on a slow connection get first. Only the table
 * of contents (which highlights the section in view) hydrates.
 *
 * The site header above it carries the way back, so there is no "back"
 * button here any more.
 */
export function LegalShell({
  title,
  titleArt,
  updated,
  intro,
  changes,
  sections,
  warning,
  footerLinks,
}: {
  title: string
  /** Path to the hand-drawn title art. Falls back to a Zupiter headline. */
  titleArt?: string
  /**
   * The revision date: `iso` for the machine-readable <time>, `label` for
   * people. Legal documents carry one; the guide pages leave it out.
   */
  updated?: { iso: string; label: string }
  intro: string
  /** "Co się zmieniło": what this revision changed, a few short lines. */
  changes?: readonly string[]
  sections: LegalSection[]
  warning?: React.ReactNode
  footerLinks: { href: string; label: string }[]
}) {
  return (
    // overflow-x-clip: a tilted card's rotated box still counts as scrollable
    // overflow, and a 9000 px card at 0.3deg sticks out by ~24 px. clip (not
    // hidden) creates no scroll container, so the sticky contents keep working.
    <section className="mx-auto w-full max-w-[960px] overflow-x-clip px-4 pb-16 pt-8 sm:px-[clamp(1rem,4vw,2.5rem)]">
      {/* Title art + last-updated tape */}
      <div className="mb-2 flex flex-wrap items-end gap-4">
        {titleArt ? (
          <h1 className="m-0">
            <img
              src={titleArt}
              alt={title}
              draggable={false}
              className="h-[64px] w-auto select-none sm:h-[74px]"
              style={{ filter: 'drop-shadow(0 6px 14px rgb(123 47 242 / 0.45))' }}
            />
          </h1>
        ) : (
          <h1
            className="m-0 font-display text-[clamp(1.9rem,4.4vw,2.75rem)] uppercase leading-[1.02] tracking-[1px] text-[var(--gg-ink)]"
            style={{ textShadow: '4px 4px 0 var(--gg-purple)' }}
          >
            {title}
          </h1>
        )}
        <span className="flex-1" />
        {updated && (
          <p className="m-0 -rotate-[1.5deg] border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-[11px] py-[5px] font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
            Ostatnia aktualizacja: <time dateTime={updated.iso}>{updated.label}</time>
          </p>
        )}
      </div>

      <p className={cn('mt-0 font-ui text-[15px] text-[var(--gg-muted)]', changes?.length ? 'mb-5' : 'mb-7')}>{intro}</p>

      {changes && changes.length > 0 && <LegalChanges items={changes} />}

      {/* minmax(0,1fr) on phones too: an implicit `auto` column grows to the
          widest card's min-content (a long storage key, the hotkey table) and
          pushes the whole page sideways at 360 px. */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
        <LegalToc sections={sections.map(({ id, title: t }) => ({ id, title: t }))} />

        {/* Sections */}
        <div className="flex min-w-0 flex-col gap-[18px]">
          {sections.map((s, i) => (
            <article
              key={s.id}
              id={s.id}
              className={cn(
                'scroll-mt-24 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-[18px] shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]',
                // Tilt from md up only: on a phone the long cards are thousands
                // of px tall, so the same angle drifts their edges off screen.
                i % 2 ? 'md:rotate-[0.3deg]' : 'md:-rotate-[0.3deg]',
              )}
            >
              <div className="mb-2.5 flex items-center gap-3">
                <span className="flex h-[38px] w-[38px] flex-none -rotate-[4deg] items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-purple)] font-num text-[19px] text-white shadow-[3px_3px_0_var(--gg-shadow)]">
                  {i + 1}
                </span>
                <h2 className="m-0 font-display text-[19px] uppercase tracking-[1px] text-[var(--gg-ink)]">
                  {s.title}
                </h2>
              </div>
              <div className="flex flex-col gap-3">{s.content}</div>
            </article>
          ))}

          {warning}

          <div className="flex flex-wrap gap-x-5 border-t-2 border-dashed border-[var(--gg-rule)] pt-2">
            {footerLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="inline-flex min-h-11 items-center font-mono text-[11px] font-bold uppercase tracking-[1.5px] text-[var(--gg-meta)] no-underline transition-colors hover:text-[var(--gg-pink)]"
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
