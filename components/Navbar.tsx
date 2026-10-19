'use client'

import Link from 'next/link'
import { UserAvatar } from '@/components/UserAvatar'
import { SearchBar } from '@/components/SearchBar'
import ThemeToggle from '@/components/ThemeToggle'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { cn } from '@/lib/utils'
import NotificationBell from '@/features/notifications/NotificationBell'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { GGChip, GGNum } from '@/components/gg'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import BoostBadge from '@/components/BoostBadge'
import StreakPill from '@/components/StreakPill'

const NAV_ITEMS = [
  { href: '/home', label: 'Główna' },
  { href: '/leaderboard', label: 'Ranking' },
  { href: '/klasy', label: 'Klasy' },
  { href: '/shop', label: 'Sklep' },
  { href: '/level-rewards', label: 'Karnet' },
  { href: '/profile', label: 'Profil' },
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

/**
 * Currency pill — coin / gem counters that deep-link to the earn page.
 *
 * The bar behind these is `--gg-deep`, which is ink-dark in *both* colour
 * schemes, so the chip keeps the design's literal dark fill instead of
 * `--gg-card` (cream in the light scheme, which would blow a hole in the bar).
 *
 * `data-gg-fly-target` is the stable hook reward-flight animations aim at.
 * Note the pill is `hidden sm:flex`, so below `sm` it measures 0×0.
 */
function CurrencyPill({
  icon,
  value,
  tone,
  flyTarget,
  size = 22,
}: {
  icon: string | null
  value: number
  tone: string
  flyTarget: 'coins' | 'gems'
  size?: number
}) {
  return (
    <Link
      href="/earn"
      title="Zdobywaj więcej"
      data-gg-fly-target={flyTarget}
      className="hidden items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[#241B33] px-2.5 py-1 no-underline shadow-[2px_2px_0_rgb(0_0_0_/_0.5)] transition-transform duration-150 hover:-translate-y-0.5 sm:flex"
    >
      {icon && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={icon} alt="" aria-hidden draggable={false} style={{ width: size }} />
      )}
      <GGNum className={cn('text-sm', tone)}>{value.toLocaleString('pl-PL')}</GGNum>
    </Link>
  )
}

export default function Navbar({
  coins,
  gems,
  level,
  avatarUrl,
  username,
  isAdmin,
  isModerator,
  unreadCount,
  dailyAvailable,
  frameEffect,
  isAuthenticated,
}: NavbarProps) {
  const pathname = usePathname()
  // Live numbers when the (app) shell's provider is above us; the server props
  // stay the fallback (and the SSR value) so nothing changes visually.
  const app = useAppStateOptional()
  const liveCoins = app ? app.coins : coins
  const liveGems = app ? app.gems : gems
  const liveLevel = app ? app.level : level
  const logo = ggArt('logo')
  const logoMark = ggIcon('logo', 'gorka-guesser-logo')

  return (
    <nav className="sticky top-0 z-50 border-b-4 border-[var(--gg-edge)] bg-[var(--gg-deep)]">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4">

        {/* Logo + season tag */}
        <Link href="/home" className="flex shrink-0 items-center gap-2.5 no-underline">
          {/* Wordmark on wide bars, the die-cut mark once the bar gets tight. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logo}
            alt="GórkaGuesser"
            draggable={false}
            className="hidden h-10 w-auto -rotate-2 sm:block"
            style={{ filter: 'drop-shadow(3px 3px 0 rgb(0 0 0 / 0.45))' }}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logoMark}
            alt="GórkaGuesser"
            draggable={false}
            className="h-9 w-auto -rotate-3 sm:hidden"
            style={{ filter: 'drop-shadow(2px 2px 0 rgb(0 0 0 / 0.4))' }}
          />
          <GGChip tone="yellow" className="hidden rotate-2 px-2 py-0.5 text-[9px] sm:inline-flex">
            2026/2027
          </GGChip>
        </Link>

        {/* Centre nav */}
        <div className="hidden flex-1 items-center justify-center gap-1.5 lg:flex">
          {NAV_ITEMS.map(({ href, label }) => {
            // startsWith, not equality: /versus/ABC12 is still the Versus tab.
            const active = href === '/' ? pathname === '/' : (pathname?.startsWith(href) ?? false)
            const showBadge = href === '/level-rewards' && dailyAvailable
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'relative px-3.5 py-1.5 font-ui text-sm font-bold uppercase tracking-[1px] no-underline transition-colors',
                  active
                    ? '-rotate-[1.5deg] border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.4)]'
                    : 'text-[#C2B2D8] hover:text-[var(--gg-yellow)]',
                )}
              >
                {label}
                {showBadge && (
                  <span
                    className="absolute right-1 top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)]"
                    style={{ animation: 'ggpulse 1.6s infinite' }}
                  />
                )}
              </Link>
            )
          })}
        </div>

        {/* Right rail */}
        <div className="flex shrink-0 items-center gap-2">
          {isAuthenticated ? (
            <>
              <CurrencyPill icon={ggArt('coin')} value={liveCoins} tone="text-[var(--gg-yellow)]" flyTarget="coins" />
              <CurrencyPill icon={ggArt('gem')} value={liveGems} tone="text-[var(--gg-cyan)]" flyTarget="gems" size={19} />

              {/* XP is credited against the level, so the LVL chip is where an XP
                  pip should land. Same `hidden sm:flex` caveat as the pills. */}
              <span
                data-gg-fly-target="xp"
                className="hidden -rotate-2 items-center border-2 border-[var(--gg-edge)] bg-[var(--gg-purple)] px-2.5 py-1 shadow-[2px_2px_0_rgb(0_0_0_/_0.5)] sm:flex"
              >
                <GGNum className="text-[13px] text-white">LVL {liveLevel}</GGNum>
              </span>

              {/* A running potion used to be visible only on the profile page and
                  the game-over screen. BoostBadge renders null when nothing is
                  live, so it can sit here unconditionally. */}
              <BoostBadge compact className="hidden lg:inline-flex" />

              {/* The streak used to be visible only on the daily chest card. */}
              <StreakPill className="hidden -rotate-1 sm:inline-flex" />

              <NotificationBell initialUnreadCount={unreadCount} />
              <SearchBar variant="navbar" />
              <ThemeToggle />

              {/* Hover tilt only — the frame itself is a purchased cosmetic and
                  must keep the exact look the player paid for. */}
              <Link
                href="/profile"
                title="Twój profil"
                className="block no-underline transition-transform duration-150 hover:-rotate-[8deg] hover:scale-110"
              >
                <UserAvatar avatarUrl={avatarUrl} username={username} size={32} frameEffect={frameEffect} />
              </Link>

              {(isAdmin || isModerator) && (
                <Link
                  href="/moderate"
                  title="Moderacja"
                  className="hidden lg:block"
                  aria-label="Moderacja"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ggIcon('ui', 'shield')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    className="w-7 opacity-85 transition-transform duration-150 hover:scale-110"
                  />
                </Link>
              )}

              <button
                onClick={() => signOut({ callbackUrl: '/login' })}
                title="Wyloguj"
                aria-label="Wyloguj"
                className="hidden cursor-pointer p-1 opacity-70 transition-opacity hover:opacity-100 lg:block"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/gg/icons/svg/log-out.svg" alt="" aria-hidden className="w-[22px] invert" />
              </button>
            </>
          ) : (
            <>
              <ThemeToggle />
              <Link
                href="/login"
                className="gg-chrome inline-flex items-center gap-1.5 px-4 py-2 font-display text-[13px] uppercase tracking-[1px] no-underline"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/gg/icons/svg/log-in.svg" alt="" aria-hidden className="w-3.5" />
                <span className="hidden sm:inline">Zaloguj się</span>
              </Link>
              <Link
                href="/register"
                className="-rotate-1 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4 py-2 font-display text-[13px] uppercase tracking-[1px] text-white no-underline shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5"
                style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
              >
                <span className="hidden sm:inline">Zarejestruj się</span>
                <span className="sm:hidden">Rejestracja</span>
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}
