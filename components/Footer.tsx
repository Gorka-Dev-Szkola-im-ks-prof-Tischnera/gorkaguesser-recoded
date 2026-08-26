import Link from 'next/link'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { GGChip } from '@/components/gg'

const NAV_LINKS = [
  { href: '/home', label: 'Główna' },
  { href: '/leaderboard', label: 'Ranking' },
  { href: '/shop', label: 'Sklep' },
  { href: '/level-rewards', label: 'Karnet' },
  { href: '/profile', label: 'Profil' },
]

const INFO_LINKS = [
  { href: '/changelog', label: 'Lista zmian' },
  { href: '/contact', label: 'Zgłoś błąd' },
  { href: '/regulamin', label: 'Regulamin' },
  { href: '/terms', label: 'Warunki korzystania' },
  { href: '/privacy', label: 'Polityka prywatności' },
]

function ColumnHeading({ children, tone }: { children: React.ReactNode; tone: string }) {
  return (
    <span className="font-num text-[13px] tracking-[3px] uppercase" style={{ color: tone }}>
      {children}
    </span>
  )
}

export default function Footer() {
  const logo = ggArt('logo')

  return (
    <footer className="mt-16 border-t-4 border-[var(--gg-edge)] bg-[var(--gg-deep)] px-5 pb-20 pt-9 sm:px-[clamp(1.25rem,4vw,2.75rem)]">
      <div className="mx-auto grid max-w-[1180px] grid-cols-[repeat(auto-fit,minmax(220px,1fr))] items-start gap-8">

        {/* Brand */}
        <div className="flex flex-col items-start gap-3">
          {logo && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={logo}
              alt="GórkaGuesser"
              draggable={false}
              className="w-[150px] -rotate-2"
              style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.45))' }}
            />
          )}
          <p className="m-0 max-w-xs font-ui text-[13px] leading-relaxed text-[#B7A8C9]">
            Zgadnij, gdzie w szkole zostało zrobione zdjęcie. 88 panoram i licznik rośnie.
          </p>
        </div>

        {/* Navigation */}
        <div className="flex flex-col gap-2">
          <ColumnHeading tone="var(--gg-lime)">Nawigacja</ColumnHeading>
          {NAV_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="font-mono text-xs text-[#C2B2D8] no-underline hover:text-[var(--gg-yellow)]"
            >
              {label}
            </Link>
          ))}
        </div>

        {/* Info */}
        <div className="flex flex-col gap-2">
          <ColumnHeading tone="var(--gg-cyan)">Info</ColumnHeading>
          {INFO_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="font-mono text-xs text-[#C2B2D8] no-underline hover:text-[var(--gg-yellow)]"
            >
              {label}
            </Link>
          ))}
        </div>

        {/* Community */}
        <div className="flex flex-col items-start gap-2.5">
          <ColumnHeading tone="var(--gg-pink)">Społeczność</ColumnHeading>
          <span className="font-ui text-[13px] text-[#B7A8C9]">
            Wbijaj na Discorda i zgłaszaj własne lokacje.
          </span>
          <a href="/discord" className="no-underline">
            <GGChip tone="lime" tilt className="px-3 py-1.5 text-[11px] tracking-[1px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('emoji', 'alien')} alt="" aria-hidden draggable={false} className="w-4" />
              Discord
            </GGChip>
          </a>
        </div>
      </div>

      <div className="mx-auto mt-7 flex max-w-[1180px] justify-center">
        <GGChip tone="yellow" className="rotate-1 px-3.5 py-1 tracking-[2px] shadow-[3px_3px_0_rgb(0_0_0_/_0.4)]">
          © {new Date().getFullYear()} Górka Guesser · Zrobione na Górce
        </GGChip>
      </div>
    </footer>
  )
}
