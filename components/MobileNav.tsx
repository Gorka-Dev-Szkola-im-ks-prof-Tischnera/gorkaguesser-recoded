'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Trophy, ShoppingBag, Star, User, LogIn } from 'lucide-react'
import { cn } from '@/lib/utils'

const AUTH_TABS = [
  { href: '/home', label: 'Główna', icon: Home },
  { href: '/leaderboard', label: 'Ranking', icon: Trophy },
  { href: '/shop', label: 'Sklep', icon: ShoppingBag },
  { href: '/level-rewards', label: 'Karnet', icon: Star },
  { href: '/profile', label: 'Profil', icon: User },
]

const GUEST_TABS = [
  { href: '/home', label: 'Główna', icon: Home },
  { href: '/leaderboard', label: 'Ranking', icon: Trophy },
  { href: '/shop', label: 'Sklep', icon: ShoppingBag },
  { href: '/login', label: 'Zaloguj', icon: LogIn },
]

interface MobileNavProps {
  dailyAvailable?: boolean
  isAuthenticated?: boolean
}

export default function MobileNav({ dailyAvailable, isAuthenticated }: MobileNavProps) {
  const pathname = usePathname()
  const tabs = isAuthenticated ? AUTH_TABS : GUEST_TABS

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 lg:hidden bg-slate-950/95 backdrop-blur-sm border-t border-slate-800">
      <div className="flex">
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = pathname === href
          const showBadge = href === '/level-rewards' && dailyAvailable
          return (
            <Link
              key={href}
              href={href}
              className="relative flex-1 flex flex-col items-center justify-center py-2 gap-0.5"
            >
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-indigo-500 rounded-full" />
              )}
              <span className="relative">
                <Icon
                  className={cn(
                    'h-5 w-5 transition-colors',
                    active ? 'text-indigo-400' : 'text-slate-500',
                  )}
                />
                {showBadge && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 border border-slate-950" />
                )}
              </span>
              <span
                className={cn(
                  'text-[10px] font-medium transition-colors',
                  active ? 'text-indigo-400' : 'text-slate-500',
                )}
              >
                {label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
