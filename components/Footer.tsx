import Link from 'next/link'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { GGChip, GGMarquee, GGSticker } from '@/components/gg'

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
  { href: '/branding', label: 'Branding i press kit' },
  { href: '/regulamin', label: 'Regulamin' },
  { href: '/terms', label: 'Warunki korzystania' },
  { href: '/privacy', label: 'Polityka prywatności' },
  { href: '/cookies', label: 'Polityka cookies' },
  { href: '/dostepnosc', label: 'Dostępność' },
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
    <footer className="relative mt-16 overflow-hidden bg-[var(--gg-deep)] pb-20">
      {/* Tape strip pasted across the top edge of the wall. */}
      <GGMarquee speed={22} className="border-t-4">
        Górka Guesser ✶ Zrobione na Górce ✶ Panoramy 360° ✶ Zgadnij gdzie to ✶&nbsp;
      </GGMarquee>

      <GGSticker
        art="cd"
        rotate={-14}
        float={5.2}
        className="pointer-events-none absolute -right-8 top-20 hidden w-40 opacity-30 lg:block"
      />

      <div className="mx-auto grid max-w-[1180px] grid-cols-[repeat(auto-fit,minmax(220px,1fr))] items-start gap-8 px-5 pt-9 sm:px-[clamp(1.25rem,4vw,2.75rem)]">

        {/* Brand */}
        <div className="flex flex-col items-start gap-3">
          {logo && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={logo}
              alt="GórkaGuesser"
              draggable={false}
              className="w-[172px] -rotate-2"
              style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.45))' }}
            />
          )}
          <p className="m-0 max-w-xs font-ui text-[13px] leading-relaxed text-[#B7A8C9]">
            Zgadnij, gdzie w szkole zostało zrobione zdjęcie. Panoramy 360° z całej Górki, a baza wciąż rośnie.
          </p>
        </div>

        {/* Navigation */}
        <div className="flex flex-col gap-2">
          <ColumnHeading tone="var(--gg-lime)">Nawigacja</ColumnHeading>
          {NAV_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="w-fit font-mono text-xs text-[#C2B2D8] no-underline decoration-dashed underline-offset-4 transition-colors hover:text-[var(--gg-yellow)] hover:underline"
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
              className="w-fit font-mono text-xs text-[#C2B2D8] no-underline decoration-dashed underline-offset-4 transition-colors hover:text-[var(--gg-yellow)] hover:underline"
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
              <img src={ggIcon('emoji', 'alien')} alt="" aria-hidden draggable={false} className="w-5" />
              Discord
            </GGChip>
          </a>
        </div>
      </div>

      <div className="mx-auto mt-7 flex max-w-[1180px] justify-center px-5">
        <GGChip tone="yellow" className="rotate-1 px-3.5 py-1 tracking-[2px] shadow-[3px_3px_0_rgb(0_0_0_/_0.4)]">
          © {new Date().getFullYear()} Górka Guesser · Zrobione na Górce
        </GGChip>
      </div>
    </footer>
  )
}
