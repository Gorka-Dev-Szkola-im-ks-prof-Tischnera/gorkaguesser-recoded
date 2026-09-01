'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ggIcon } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'

/* eslint-disable @next/next/no-img-element -- design art is served straight
   from /public at a fixed size; the optimiser adds a request for no benefit. */

export interface LegalSection {
  id: string
  title: string
  content: React.ReactNode
}

/** Pakenham body copy inside a legal section. */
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

/** Inline emphasis — lifts a term out of the muted body copy. */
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
 * The legal-page chassis: title art, the sticky dashed table of contents and
 * the numbered, tilted section cards. Shared by /terms, /regulamin and
 * /privacy so the three pages stay one document family.
 */
export function LegalShell({
  title,
  titleArt,
  updated,
  intro,
  sections,
  warning,
  footerLinks,
  backHref = '/',
  backLabel = 'Ekran główny',
}: {
  title: string
  /** Path to the hand-drawn title art. Falls back to a Zupiter headline. */
  titleArt?: string
  updated: string
  intro: string
  sections: LegalSection[]
  warning?: React.ReactNode
  footerLinks: { href: string; label: string }[]
  /**
   * Where the button at the top goes.
   *
   * A destination, not `history.back()`. These three pages are in
   * `PUBLIC_PATHS`, so they are routinely opened cold — from a footer link in a
   * new tab, from a search result, from a link someone pasted in a chat. In all
   * of those there is no in-app history entry, and `history.back()` either did
   * nothing at all or walked the reader off the site entirely.
   */
  backHref?: string
  backLabel?: string
}) {
  const idKey = sections.map((s) => s.id).join('|')
  const [active, setActive] = useState(sections[0]?.id ?? '')

  useEffect(() => {
    const els = idKey
      .split('|')
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null)
    if (els.length === 0) return

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-100px 0px -55% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [idKey])

  return (
    <section className="mx-auto w-full max-w-[960px] px-4 pb-16 pt-8 sm:px-[clamp(1rem,4vw,2.5rem)]">
      <Link
        href={backHref}
        className="mb-6 inline-flex items-center gap-2 border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] no-underline transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
      >
        <img
          src={ggIcon('ui', 'arrow-left')}
          alt=""
          aria-hidden
          draggable={false}
          width={14}
          height={14}
          className="w-[14px] select-none"
        />
        {backLabel}
      </Link>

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
        <span className="-rotate-[1.5deg] border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-[11px] py-[5px] font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
          Aktualizacja: {updated}
        </span>
      </div>

      <p className="mb-7 mt-0 font-ui text-[15px] text-[var(--gg-muted)]">{intro}</p>

      <div className="grid items-start gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
        {/* Table of contents */}
        <aside className="top-6 -rotate-[0.4deg] overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)] md:sticky">
          <div className="border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-3.5 py-2.5">
            <span className="font-num text-[12px] tracking-[2px] text-white">SPIS TREŚCI</span>
          </div>
          <nav className="flex flex-col" aria-label="Spis treści">
            {sections.map((s, i) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                aria-current={active === s.id ? 'true' : undefined}
                className={cn(
                  'border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-[9px] font-ui text-[12px] font-bold no-underline transition-colors last:border-b-0',
                  active === s.id ? 'text-[var(--gg-pink)]' : 'text-[var(--gg-muted)] hover:text-[var(--gg-ink)]',
                )}
              >
                {i + 1}. {s.title}
              </a>
            ))}
          </nav>
        </aside>

        {/* Sections */}
        <div className="flex flex-col gap-[18px]">
          {sections.map((s, i) => (
            <article
              key={s.id}
              id={s.id}
              className={cn(
                'scroll-mt-24 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-[18px] shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]',
                i % 2 ? 'rotate-[0.3deg]' : '-rotate-[0.3deg]',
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

          <div className="flex flex-wrap gap-x-5 gap-y-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-4">
            {footerLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="font-mono text-[10px] font-bold uppercase tracking-[1.5px] text-[var(--gg-meta)] no-underline transition-colors hover:text-[var(--gg-pink)]"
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
