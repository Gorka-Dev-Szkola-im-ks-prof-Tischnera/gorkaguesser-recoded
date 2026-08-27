import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import Link from 'next/link'
import Footer from '@/components/Footer'
import { ggArt, ggIcon, ggSvg } from '@/lib/ggAssets'
import { GGButton, GGChip, GGDotWash, GGMarquee, GGScrim, GGSticker, GGSurface } from '@/components/gg'

const FEATURES = [
  {
    icon: ggIcon('nature', 'map-pin'),
    title: 'Panoramy 360°',
    desc: 'Eksploruj każdy zakątek szkoły w trybie panoramicznym i szukaj wskazówek.',
    href: '/guest-game',
    tone: 'var(--gg-pink)',
    tilt: '-rotate-[0.7deg]',
  },
  {
    icon: ggIcon('fun', 'trophy'),
    title: 'Ranking',
    desc: 'Walcz o pierwsze miejsce w globalnym rankingu i zbieraj nagrody za poziomy.',
    href: '/leaderboard',
    tone: 'var(--gg-yellow)',
    tilt: 'rotate-[0.5deg]',
  },
  {
    icon: ggIcon('fun', 'target'),
    title: 'Tryb Versus',
    desc: 'Rywalizuj z innymi graczami w czasie rzeczywistym w trybie na żywo.',
    href: '/versus',
    tone: 'var(--gg-purple)',
    tilt: '-rotate-[0.4deg]',
  },
  {
    icon: ggIcon('object', 'shopping-cart'),
    title: 'Sklep',
    desc: 'Zdobywaj monety i gemy, personalizuj profil ramkami, motywami i tytułami.',
    href: '/shop',
    tone: 'var(--gg-cyan)',
    tilt: 'rotate-[0.8deg]',
  },
]

export default async function RootPage() {
  const session = await auth()
  if (session) redirect('/home')

  const hero = ggArt('bgSolo')
  const logo = ggArt('logo')

  return (
    <div className="flex min-h-screen flex-col">
      {/* ── GUEST NAV ─────────────────────────────────────────────────────── */}
      <nav className="flex items-center gap-4 border-b-4 border-[var(--gg-edge)] bg-[var(--gg-deep)] px-4 py-2.5 sm:px-[22px]">
        <Link href="/" className="flex flex-none items-center gap-2.5 no-underline">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logo}
            alt="Górka Guesser"
            draggable={false}
            className="h-8 w-auto -rotate-2 sm:h-9"
            style={{ filter: 'drop-shadow(3px 3px 0 rgb(0 0 0 / 0.45))' }}
          />
          <GGChip tone="yellow" className="hidden rotate-2 px-2 py-0.5 text-[9px] sm:inline-flex">
            Lato 2026
          </GGChip>
        </Link>

        <div className="hidden flex-1 items-center justify-center gap-1.5 md:flex">
          <span className="-rotate-[1.5deg] border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3.5 py-1.5 font-ui text-sm font-bold uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.4)]">
            Główna
          </span>
          <Link
            href="/leaderboard"
            className="px-3.5 py-1.5 font-ui text-sm font-bold uppercase tracking-[1px] text-[#C2B2D8] no-underline transition-colors hover:text-[var(--gg-yellow)]"
          >
            Ranking
          </Link>
          <Link
            href="/shop"
            className="px-3.5 py-1.5 font-ui text-sm font-bold uppercase tracking-[1px] text-[#C2B2D8] no-underline transition-colors hover:text-[var(--gg-yellow)]"
          >
            Sklep
          </Link>
        </div>

        <div className="ml-auto flex flex-none items-center gap-2.5 md:ml-0">
          <Link
            href="/login"
            className="gg-chrome inline-flex items-center gap-2 px-4 py-2 font-display text-[13px] uppercase tracking-[1px] no-underline"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ggSvg('log-in')} alt="" aria-hidden draggable={false} className="w-3.5" />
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
        </div>
      </nav>

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b-4 border-[var(--gg-edge)] bg-[#0d060f]">
        {hero && (
          <span
            aria-hidden
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url('${hero}')` }}
          />
        )}
        <GGScrim from="rgb(11 7 19 / 0.6)" to="rgb(11 7 19 / 0.88)" />
        <GGDotWash />

        <GGSticker art="balloon" rotate={8} float={4} className="absolute right-[6%] top-[10%] w-[clamp(4rem,8vw,7.5rem)]" />
        <GGSticker art="cd" float={4.6} delay={0.4} className="absolute bottom-[24%] left-[5%] w-[clamp(3.75rem,7vw,6.5rem)]" />
        <GGSticker art="star" rotate={-12} float={3.4} delay={0.2} className="absolute right-[14%] top-[52%] hidden w-16 lg:block" />

        <div className="relative mx-auto flex max-w-[1180px] flex-col items-center gap-5 px-5 pb-24 pt-16 text-center sm:px-[clamp(1.25rem,4vw,2.75rem)]">
          <GGChip tone="lime" tilt className="shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.35)]">
            <span className="h-2 w-2 rounded-full bg-[#141118]" style={{ animation: 'ggpulse 1.6s infinite' }} />
            Otwarta beta
          </GGChip>

          {logo ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={logo}
              alt="Górka Guesser"
              draggable={false}
              className="w-[min(480px,80vw)] -rotate-2"
              style={{ filter: 'drop-shadow(0 14px 22px rgb(0 0 0 / 0.45))' }}
            />
          ) : (
            <h1
              className="m-0 font-display text-[clamp(2.5rem,7vw,4.5rem)] uppercase leading-none tracking-[2px] text-white"
              style={{ textShadow: '5px 5px 0 var(--gg-purple)' }}
            >
              Górka Guesser
            </h1>
          )}

          <p
            className="m-0 max-w-[540px] font-ui text-[17px] leading-relaxed text-[#FBEFFF]"
            style={{ textShadow: '0 2px 0 rgb(0 0 0 / 0.4)' }}
          >
            Zgadnij, gdzie w szkole zostało zrobione to zdjęcie. Graj za darmo, bez konta.
          </p>

          <div className="mt-1 flex flex-wrap items-center justify-center gap-4">
            <GGButton as={Link} href="/guest-game" size="lg">
              Graj jako gość
            </GGButton>
            <Link
              href="/register"
              className="gg-chrome inline-flex items-center px-7 py-3.5 font-display text-[15px] uppercase tracking-[2px] no-underline"
            >
              Zarejestruj się
            </Link>
          </div>

          <Link
            href="/login"
            className="font-mono text-xs font-bold uppercase tracking-[1px] text-[#C2B2D8] no-underline hover:text-[var(--gg-yellow)]"
          >
            Masz konto? Zaloguj się →
          </Link>
        </div>

        <GGMarquee className="absolute inset-x-0 bottom-0 border-b-0">
          Górka Guesser ✶ Zgadnij gdzie to ✶ 88 panoram ✶ Graj za darmo ✶ Zero nudy ✶&nbsp;
        </GGMarquee>
      </section>

      {/* ── FEATURES ──────────────────────────────────────────────────────── */}
      <section className="mx-auto grid w-full max-w-[1180px] grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-5 px-4 py-14 sm:px-[clamp(1rem,4vw,2.5rem)]">
        {FEATURES.map(({ icon, title, desc, href, tone, tilt }) => (
          <GGSurface
            key={title}
            as={Link}
            href={href}
            interactive
            className={`flex flex-col items-start gap-3 p-5 no-underline ${tilt}`}
          >
            <span
              className="flex h-12 w-12 -rotate-2 items-center justify-center border-2 border-[var(--gg-edge)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)]"
              style={{ background: tone }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={icon} alt="" aria-hidden draggable={false} className="w-7" />
            </span>
            <h3 className="m-0 font-display text-lg uppercase tracking-[1px] text-[var(--gg-ink)]">
              {title}
            </h3>
            <p className="m-0 font-ui text-sm leading-relaxed text-[var(--gg-muted)]">{desc}</p>
          </GGSurface>
        ))}
      </section>

      <Footer />
    </div>
  )
}
