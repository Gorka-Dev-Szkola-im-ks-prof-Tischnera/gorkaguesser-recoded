import Link from 'next/link'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { GGChip, GGMarquee, GGSticker } from '@/components/gg'

/**
 * The footer renders for guests and players alike and cannot tell them apart
 * (it is mounted from client pages too), so every link here works for both:
 * /home is the main menu in a guest and a player version, and the rest are
 * public pages (see PUBLIC_EXACT / PUBLIC_PATHS in proxy.ts).
 *
 * Every link is at least 44 by 44 px, so a short label such as FAQ is not a
 * 20 px wide target. On a phone the two link columns sit side by side
 * so the footer does not turn into one long list.
 */
const PLAY_LINKS = [
  { href: '/home', label: 'Graj' },
  { href: '/guest-game', label: 'Gra bez konta' },
  { href: '/jak-grac', label: 'Jak grać' },
  { href: '/tryby', label: 'Tryby gry' },
  { href: '/leaderboard', label: 'Ranking' },
  { href: '/shop', label: 'Sklep' },
  { href: '/lern-map', label: 'Plan szkoły' },
]

const INFO_LINKS = [
  { href: '/faq', label: 'FAQ' },
  { href: '/o-nas', label: 'O projekcie' },
  { href: '/changelog', label: 'Nowości' },
  { href: '/contact', label: 'Kontakt i błędy' },
  { href: '/branding', label: 'Press kit' },
  { href: '/regulamin', label: 'Regulamin' },
  { href: '/privacy', label: 'Prywatność' },
  { href: '/cookies', label: 'Cookies' },
  { href: '/dostepnosc', label: 'Dostępność' },
]

const LINK =
  'flex min-h-11 w-fit min-w-11 items-center font-ui text-[14px] font-bold text-[#C2B2D8] no-underline decoration-dashed underline-offset-4 transition-colors hover:text-[var(--gg-yellow)] hover:underline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--gg-yellow)]'

function ColumnHeading({ children, tone }: { children: React.ReactNode; tone: string }) {
  return (
    <h2 className="m-0 mb-1 font-num text-[13px] font-normal uppercase tracking-[3px]" style={{ color: tone }}>
      {children}
    </h2>
  )
}

export default function Footer() {
  return (
    <footer className="relative mt-16 overflow-hidden bg-[var(--gg-deep)] pb-[calc(5rem+env(safe-area-inset-bottom))]">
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

      <div className="mx-auto grid max-w-[1180px] grid-cols-2 items-start gap-x-6 gap-y-8 px-[max(1.25rem,env(safe-area-inset-left))] pt-9 md:grid-cols-[1.3fr_1fr_1fr_1fr]">

        {/* Brand */}
        <div className="col-span-2 flex flex-col items-start gap-3 md:col-span-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ggArt('logoEmail')}
            alt="GórkaGuesser"
            width={460}
            height={471}
            draggable={false}
            className="h-auto w-[120px] -rotate-3"
            style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.45))' }}
          />
          <p className="m-0 max-w-xs font-ui text-[14px] leading-relaxed text-[#B7A8C9]">
            Zgadnij, gdzie w szkole zrobiono zdjęcie. Prawdziwe panoramy 360° z całej Górki.
          </p>
        </div>

        <nav aria-label="Gra" className="flex flex-col">
          <ColumnHeading tone="var(--gg-lime)">Gra</ColumnHeading>
          {PLAY_LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className={LINK}>
              {label}
            </Link>
          ))}
        </nav>

        <nav aria-label="Informacje" className="flex flex-col">
          <ColumnHeading tone="var(--gg-cyan)">Info</ColumnHeading>
          {INFO_LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className={LINK}>
              {label}
            </Link>
          ))}
        </nav>

        {/* Community */}
        <div className="col-span-2 flex flex-col items-start gap-2.5 md:col-span-1">
          <ColumnHeading tone="var(--gg-pink)">Społeczność</ColumnHeading>
          <span className="font-ui text-[14px] text-[#B7A8C9]">
            Wbijaj na Discorda i zgłaszaj własne lokacje.
          </span>
          <a
            href="/discord"
            className="flex min-h-11 items-center no-underline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--gg-yellow)]"
          >
            <GGChip tone="lime" tilt className="px-3.5 py-2 text-[12px] tracking-[1px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('emoji', 'alien')} alt="" aria-hidden draggable={false} className="w-5" />
              Discord
            </GGChip>
          </a>
        </div>
      </div>

      <div className="mx-auto mt-8 flex max-w-[1180px] justify-center px-5">
        <GGChip tone="yellow" className="rotate-1 px-3.5 py-1 text-[11px] tracking-[2px] shadow-[3px_3px_0_rgb(0_0_0_/_0.4)]">
          © {new Date().getFullYear()} Górka Guesser · Zrobione na Górce
        </GGChip>
      </div>
    </footer>
  )
}
