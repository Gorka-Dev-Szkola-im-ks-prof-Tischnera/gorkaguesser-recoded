'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { ggIcon, ggSvg } from '@/lib/ggAssets'

interface Tab {
  href: string
  label: string
  icon: string
}

const AUTH_TABS: Tab[] = [
  { href: '/home', label: 'Główna', icon: ggIcon('nature', 'mountain') },
  { href: '/leaderboard', label: 'Ranking', icon: ggIcon('fun', 'trophy') },
  { href: '/klasy', label: 'Klasy', icon: ggIcon('object', 'backpack') },
  { href: '/shop', label: 'Sklep', icon: ggIcon('object', 'shopping-cart') },
  { href: '/level-rewards', label: 'Karnet', icon: ggIcon('nature', 'star') },
  { href: '/profile', label: 'Profil', icon: ggIcon('emoji', 'smiley') },
]

const GUEST_TABS: Tab[] = [
  { href: '/home', label: 'Główna', icon: ggIcon('nature', 'mountain') },
  { href: '/leaderboard', label: 'Ranking', icon: ggIcon('fun', 'trophy') },
  { href: '/shop', label: 'Sklep', icon: ggIcon('object', 'shopping-cart') },
  { href: '/login', label: 'Zaloguj', icon: ggSvg('log-in') },
]

interface MobileNavProps {
  dailyAvailable?: boolean
  isAuthenticated?: boolean
}

export default function MobileNav({ dailyAvailable, isAuthenticated }: MobileNavProps) {
  const pathname = usePathname()
  const tabs = isAuthenticated ? AUTH_TABS : GUEST_TABS

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 flex border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] lg:hidden">
      {tabs.map(({ href, label, icon }) => {
        // startsWith, not equality: /versus/ABC12 is still the Versus tab.
        const active = href === '/' ? pathname === '/' : (pathname?.startsWith(href) ?? false)
        const showBadge = href === '/level-rewards' && dailyAvailable
        return (
          <Link
            key={href}
            href={href}
            className="relative flex flex-1 flex-col items-center gap-0.5 py-2 no-underline"
          >
            {active && (
              <span className="absolute left-1/2 top-0 h-[3px] w-8 -translate-x-1/2 bg-[var(--gg-pink)]" />
            )}
            {showBadge && (
              <span
                className="absolute right-[26%] top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)]"
                style={{ animation: 'ggpulse 1.6s infinite' }}
              />
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={icon}
              alt=""
              aria-hidden
              draggable={false}
              className={cn(
                'w-7 transition-transform duration-150',
                icon.endsWith('.svg') && 'invert',
                active ? 'scale-110 opacity-100' : 'opacity-60',
              )}
              style={
                active
                  ? {
                      /* Keep the invert when the tab art is one of the line SVGs —
                         an inline `filter` would otherwise drop it. */
                      filter: icon.endsWith('.svg')
                        ? 'invert(1) drop-shadow(2px 3px 0 rgb(0 0 0 / 0.45))'
                        : 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.45))',
                    }
                  : undefined
              }
            />
            <span
              className={cn(
                'font-mono text-[8px] font-bold uppercase tracking-[1px]',
                active ? 'text-[var(--gg-pink)]' : 'text-[#9587AE]',
              )}
            >
              {label}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}
