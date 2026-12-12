'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

/**
 * The legal pages' table of contents, the one interactive part of
 * LegalShell: it marks the section currently in view.
 *
 * Sticky from `md` up, offset below the sticky site header (64 px) so the two
 * never overlap. On a phone it is a plain list above the sections.
 */
export function LegalToc({ sections }: { sections: { id: string; title: string }[] }) {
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
    <aside className="top-[88px] -rotate-[0.4deg] overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)] md:sticky">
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
              'flex min-h-11 items-center border-b-2 border-dashed border-[var(--gg-rule)] px-3.5 py-2 font-ui text-[13px] font-bold no-underline transition-colors last:border-b-0',
              active === s.id ? 'text-[var(--gg-pink-text)]' : 'text-[var(--gg-muted)] hover:text-[var(--gg-ink)]',
            )}
          >
            {i + 1}. {s.title}
          </a>
        ))}
      </nav>
    </aside>
  )
}
