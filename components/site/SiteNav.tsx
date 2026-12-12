'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

/**
 * The public pages worth a link from every screen. All of them are open to a
 * guest (see PUBLIC_EXACT / PUBLIC_PATHS in proxy.ts), so the same list serves
 * a visitor and a signed-in player.
 */
export const SITE_NAV = [
  { href: '/leaderboard', label: 'Ranking' },
  { href: '/shop', label: 'Sklep' },
  { href: '/lern-map', label: 'Plan szkoły' },
  { href: '/changelog', label: 'Nowości' },
] as const

/**
 * The header's links, in two shapes:
 *
 *   bar    inline in the header bar, from `md` up;
 *   strip  a row of stickers under the bar on phones, scrollable sideways
 *          if a long label ever pushes it past the screen.
 *
 * A client component only so the current page can be marked with
 * `aria-current`; the links themselves are plain anchors in the server HTML.
 */
export default function SiteNav({ variant, className }: { variant: 'bar' | 'strip'; className?: string }) {
  const pathname = usePathname()

  if (variant === 'strip') {
    return (
      <nav aria-label="Na skróty" className={cn('gg-site-strip', className)}>
        <ul className="m-0 flex list-none gap-2 p-0">
          {SITE_NAV.map(({ href, label }, i) => {
            const active = pathname === href
            return (
              <li key={href} className="flex-none">
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn('gg-site-chip', i % 2 ? 'rotate-[1deg]' : '-rotate-[1deg]', active && 'is-active')}
                >
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    )
  }

  return (
    <nav aria-label="Główna nawigacja" className={className}>
      <ul className="m-0 flex list-none items-center gap-1 p-0">
        {SITE_NAV.map(({ href, label }) => {
          const active = pathname === href
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn('gg-site-link', active && 'is-active')}
              >
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
