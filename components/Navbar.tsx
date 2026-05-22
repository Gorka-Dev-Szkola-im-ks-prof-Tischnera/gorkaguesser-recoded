'use client'

import Link from 'next/link'
import Image from 'next/image'
import { UserAvatar } from '@/components/UserAvatar'
import { SearchBar } from '@/components/SearchBar'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { Home, Trophy, ShoppingBag, Star, User, LogOut, Shield, LogIn, UserPlus } from 'lucide-react'
import { cn } from '@/lib/utils'
import NotificationBell from '@/features/notifications/NotificationBell'

const NAV_ITEMS = [
  { href: '/home', label: 'Główna', icon: Home },
  { href: '/leaderboard', label: 'Ranking', icon: Trophy },
  { href: '/shop', label: 'Sklep', icon: ShoppingBag },
  { href: '/level-rewards', label: 'Karnet', icon: Star },
  { href: '/profile', label: 'Profil', icon: User },
]

interface NavbarProps {
  coins: number
  gems: number
  level: number
  avatarUrl: string | null
  username: string
  isAdmin: boolean
  isModerator: boolean
  unreadCount: number
  dailyAvailable?: boolean
  frameEffect?: string | null
  isAuthenticated: boolean
}

export default function Navbar({ coins, gems, level, avatarUrl, username, isAdmin, isModerator, unreadCount, dailyAvailable, frameEffect, isAuthenticated }: NavbarProps) {
  const pathname = usePathname()

  return (
    <nav className="sticky top-0 z-50 border-b border-slate-800/60 bg-slate-950/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 h-14 gap-4">

        {/* Logo */}
        <Link href="/home" className="flex items-center gap-2 hover:opacity-80 transition-opacity shrink-0 group">
          <Image
            src="/logo/GG_Logo_Notxt_nobg.png"
            alt="GórkaGuesser"
            width={28}
            height={28}
            className="h-7 w-7 object-contain"
          />
          <div className="flex items-center gap-2">
            <span className="font-bold text-lg text-indigo-400 hidden sm:inline">GórkaGuesser</span>
            <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-500/30 border border-amber-500/50 text-amber-300 shrink-0">
              LATO 2026
            </span>
          </div>
        </Link>

        {/* Center nav (desktop only) */}
        <div className="hidden lg:flex items-center gap-0.5 flex-1 justify-center">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href
            const showBadge = href === '/level-rewards' && dailyAvailable
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
                  active
                    ? 'text-slate-100 bg-slate-800'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50',
                )}
              >
                <span className="relative">
                  <Icon className="h-4 w-4" />
                  {showBadge && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500" />
                  )}
                </span>
                {label}
                {active && (
                  <span className="absolute bottom-0 left-3 right-3 h-0.5 bg-indigo-500 rounded-full" />
                )}
              </Link>
            )
          })}
        </div>

        {/* Right: stats + avatar (authenticated) OR login/register (guest) */}
        <div className="flex items-center gap-2 shrink-0">
          {isAuthenticated ? (
            <>
              {/* Coins */}
              <Link href="/earn" className="group hidden sm:flex items-center gap-1.5 bg-slate-800/80 hover:bg-slate-800 rounded-lg px-2.5 py-1.5 transition-colors">
                <Image src="/icons/Coins_money.png" alt="coins" width={16} height={16} className="w-4 h-4 object-contain" />
                <span className="text-sm font-semibold text-amber-400 tabular-nums">{coins.toLocaleString()}</span>
                <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-[1rem] group-hover:opacity-100 transition-all duration-150 text-xs font-bold text-amber-400 leading-none">+</span>
              </Link>
              {/* Gems */}
              <Link href="/earn" className="group hidden sm:flex items-center gap-1.5 bg-slate-800/80 hover:bg-slate-800 rounded-lg px-2.5 py-1.5 transition-colors">
                <Image src="/icons/Diamond_Gems.png" alt="gems" width={16} height={16} className="w-4 h-4 object-contain" />
                <span className="text-sm font-semibold text-cyan-400 tabular-nums">{gems}</span>
                <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-[1rem] group-hover:opacity-100 transition-all duration-150 text-xs font-bold text-cyan-400 leading-none">+</span>
              </Link>
              {/* Level */}
              <div className="hidden sm:flex items-center bg-indigo-500/20 border border-indigo-500/30 rounded-lg px-2.5 py-1.5">
                <span className="text-xs font-bold text-indigo-300">Lv.{level}</span>
              </div>
              {/* Notification bell */}
              <NotificationBell initialUnreadCount={unreadCount} />
              {/* Search */}
              <SearchBar variant="navbar" />
              {/* Avatar → profile */}
              <Link href="/profile" className={`transition-all rounded-full ${frameEffect ? '' : 'ring-2 ring-slate-700 hover:ring-indigo-500/60'}`}>
                <UserAvatar avatarUrl={avatarUrl} username={username} size={32} frameEffect={frameEffect} />
              </Link>
              {/* Moderation link (admin or moderator) */}
              {(isAdmin || isModerator) && (
                <Link
                  href="/moderate"
                  title="Moderacja"
                  className={cn(
                    'hidden lg:flex items-center justify-center w-8 h-8 rounded-lg transition-colors',
                    pathname === '/moderate' ? 'text-indigo-400 bg-slate-800' : 'text-slate-500 hover:text-indigo-400 hover:bg-slate-800',
                  )}
                >
                  <Shield className="h-4 w-4" />
                </Link>
              )}
              {/* Logout (desktop) */}
              <button
                onClick={() => signOut({ callbackUrl: '/login' })}
                title="Wyloguj"
                className="hidden lg:flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="flex items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-slate-100 px-3 py-1.5 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <LogIn className="h-4 w-4" />
                <span className="hidden sm:inline">Zaloguj się</span>
              </Link>
              <Link
                href="/register"
                className="flex items-center gap-1.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 rounded-lg transition-colors"
              >
                <UserPlus className="h-4 w-4" />
                <span className="hidden sm:inline">Zarejestruj się</span>
              </Link>
            </>
          )}
        </div>

      </div>
    </nav>
  )
}
