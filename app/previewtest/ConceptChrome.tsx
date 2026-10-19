'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { ggArt, ggAvatar, ggIcon } from '@/lib/ggAssets'
import { GGChip, GGNum } from '@/components/gg'

/*
 * The proposed shell. Five tabs instead of today's Główna / Ranking / Sklep /
 * Karnet / Profil: "Dziś" replaces the dashboard with a day plan, "Graj"
 * gathers every mode in one place, and Ranking moves inside Graj.
 * Sklep and Profil link to the live pages, the redesign leaves them alone.
 */
const TABS = [
  { href: '/previewtest/home', label: 'Dziś', icon: ggIcon('nature', 'sun'), dot: true },
  { href: '/previewtest/graj', label: 'Graj', icon: ggIcon('nature', 'map-pin') },
  { href: '/previewtest/karnet', label: 'Karnet', icon: ggIcon('nature', 'star') },
  { href: '/shop', label: 'Sklep', icon: ggIcon('object', 'shopping-cart') },
  { href: '/profile', label: 'Profil', icon: ggIcon('emoji', 'smiley') },
]

const CONCEPTS = [
  { href: '/previewtest', label: 'Spis' },
  { href: '/previewtest/home', label: 'Dziś' },
  { href: '/previewtest/graj', label: 'Graj' },
  { href: '/previewtest/wynik', label: 'Po grze' },
  { href: '/previewtest/karnet', label: 'Karnet' },
]

function Pill({ icon, value, tone, size = 20 }: { icon: string; value: string; tone: string; size?: number }) {
  return (
    <span className="hidden items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[#241B33] px-2.5 py-1 shadow-[2px_2px_0_rgb(0_0_0_/_0.5)] sm:flex">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={icon} alt="" aria-hidden draggable={false} style={{ width: size }} />
      <GGNum className={cn('text-sm', tone)}>{value}</GGNum>
    </span>
  )
}

export default function ConceptChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? ''
  const isActive = (href: string) => (href === '/previewtest' ? pathname === href : pathname.startsWith(href))

  return (
    <div className="flex min-h-screen flex-col bg-[var(--gg-body)]">
      <nav className="sticky top-0 z-50 border-b-4 border-[var(--gg-edge)] bg-[var(--gg-deep)]">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4">
          <Link href="/previewtest/home" className="flex shrink-0 items-center gap-2.5 no-underline">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ggArt('logo')}
              alt="GórkaGuesser"
              draggable={false}
              className="hidden h-10 w-auto -rotate-2 sm:block"
              style={{ filter: 'drop-shadow(3px 3px 0 rgb(0 0 0 / 0.45))' }}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ggIcon('logo', 'gorka-guesser-logo')}
              alt="GórkaGuesser"
              draggable={false}
              className="h-9 w-auto -rotate-3 sm:hidden"
            />
          </Link>

          <div className="hidden flex-1 items-center justify-center gap-1.5 lg:flex">
            {TABS.map(({ href, label, dot }) => {
              const active = isActive(href)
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
                  {dot && !active && (
                    <span
                      className="absolute right-1 top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)]"
                      style={{ animation: 'ggpulse 1.6s infinite' }}
                    />
                  )}
                </Link>
              )
            })}
          </div>

          {/* Mock right rail: the streak sits first now, because the whole
              loop is built around keeping it alive. */}
          <div className="flex shrink-0 items-center gap-2">
            <span className="flex -rotate-1 items-center gap-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-orange)] px-2 py-1 shadow-[2px_2px_0_rgb(0_0_0_/_0.5)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('nature', 'fire')} alt="" aria-hidden draggable={false} className="w-5" />
              <GGNum className="text-sm text-white">6</GGNum>
            </span>
            <Pill icon={ggArt('coin')} value="2 340" tone="text-[var(--gg-yellow)]" size={22} />
            <Pill icon={ggArt('gem')} value="48" tone="text-[var(--gg-cyan)]" size={19} />
            <span className="hidden -rotate-2 items-center border-2 border-[var(--gg-edge)] bg-[var(--gg-purple)] px-2.5 py-1 shadow-[2px_2px_0_rgb(0_0_0_/_0.5)] sm:flex">
              <GGNum className="text-[13px] text-white">LVL 23</GGNum>
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ggAvatar(2)}
              alt=""
              aria-hidden
              draggable={false}
              className="h-8 w-8 rounded-full border-2 border-[var(--gg-halo)] object-cover"
            />
          </div>
        </div>
      </nav>

      {/* Concept switcher: not part of the design, just a way around. */}
      <div className="border-b-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2">
          <GGChip tone="yellow" tilt>
            Koncept
          </GGChip>
          <span className="mr-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
            Wszystkie liczby są przykładowe
          </span>
          {CONCEPTS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                'border-2 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] no-underline',
                pathname === href
                  ? 'border-[var(--gg-edge)] bg-[var(--gg-ink)] text-[var(--gg-paper)]'
                  : 'border-transparent text-[var(--gg-muted)] hover:border-[var(--gg-edge)]',
              )}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      <div className="flex-1 pb-20 lg:pb-0">{children}</div>

      <nav className="fixed inset-x-0 bottom-0 z-50 flex border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] lg:hidden">
        {TABS.map(({ href, label, icon, dot }) => {
          const active = isActive(href)
          return (
            <Link key={href} href={href} className="relative flex flex-1 flex-col items-center gap-0.5 py-2 no-underline">
              {active && <span className="absolute left-1/2 top-0 h-[3px] w-8 -translate-x-1/2 bg-[var(--gg-pink)]" />}
              {dot && !active && (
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
                className={cn('w-7 transition-transform duration-150', active ? 'scale-110 opacity-100' : 'opacity-60')}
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
    </div>
  )
}
