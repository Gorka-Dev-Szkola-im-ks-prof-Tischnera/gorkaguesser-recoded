import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import Link from 'next/link'
import { xpProgress } from '@/lib/levelUtils'
import Footer from '@/components/Footer'
import HomeHero from '@/components/HomeHero'
import PatchNotesModal from '@/components/PatchNotesModal'
import AdBanner from '@/components/ads/AdBanner'
import { adSlot } from '@/lib/adSlots'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import {
  GGButton,
  GGChip,
  GGDotWash,
  GGHeading,
  GGScrim,
  GGStat,
  GGSticker,
  GGSurface,
  GGXPBar,
  GGXPRing,
} from '@/components/gg'

/** SOLO / VERSUS cover card. */
function ModeCard({
  href,
  title,
  blurb,
  bg,
  titleShadow,
  ctaTone,
  tilt,
  sticker,
}: {
  href: string
  title: string
  blurb: string
  bg: string | null
  titleShadow: string
  ctaTone: 'yellow' | 'purple'
  tilt: string
  sticker?: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className={`group relative flex min-h-[250px] flex-col justify-end overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[#0d060f] no-underline shadow-[0_0_0_3px_var(--gg-halo),8px_9px_0_var(--gg-shadow)] transition-transform duration-150 ${tilt}`}
    >
      {bg && (
        <span
          aria-hidden
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url('${bg}')` }}
        />
      )}
      <GGScrim />
      <GGDotWash opacity={0.45} />
      {sticker}
      <div className="relative flex flex-col items-start gap-2 p-6">
        <span
          className="font-display text-4xl uppercase tracking-[2px] text-white"
          style={{ textShadow: titleShadow }}
        >
          {title}
        </span>
        <span className="font-ui text-sm text-[#FFE9F4]" style={{ textShadow: '0 2px 0 rgb(0 0 0 / 0.4)' }}>
          {blurb}
        </span>
        <GGChip tone={ctaTone} tilt className="mt-1.5">
          Zagraj →
        </GGChip>
      </div>
    </Link>
  )
}

export default async function HomePage() {
  const session = await auth()

  const user = session?.user?.id
    ? await prisma.user.findUnique({
        where: { id: parseInt(session.user.id) },
        select: {
          username: true,
          level: true,
          experience: true,
          coins: true,
          gems: true,
          gamesPlayed: true,
          totalScore: true,
        },
      })
    : null

  const xp = user ? xpProgress(user.level, user.experience) : null
  const rank = user ? (await prisma.user.count({ where: { level: { gt: user.level } } })) + 1 : null

  const banner = ggArt('bannerHome')
  const nf = (n: number) => n.toLocaleString('pl-PL')

  const quickLinks = [
    { href: '/leaderboard', icon: ggIcon('fun', 'trophy'), label: 'Ranking', tilt: '-rotate-1' },
    ...(session ? [{ href: '/klasy', icon: ggIcon('object', 'backpack'), label: 'Klasy', tilt: 'rotate-[0.6deg]' }] : []),
    { href: '/shop', icon: ggIcon('object', 'shopping-cart'), label: 'Sklep', tilt: 'rotate-[0.8deg]' },
    { href: '/level-rewards', icon: ggIcon('fun', 'gift'), label: 'Nagrody', tilt: '-rotate-[0.6deg]' },
    ...(session
      ? [{ href: '/referrals', icon: ggIcon('emoji', 'fist-bump'), label: 'Zaproś znajomych', tilt: 'rotate-[0.7deg]' }]
      : []),
    { href: '/submit-location', icon: ggIcon('nature', 'map-pin'), label: 'Dodaj lokację', tilt: '-rotate-[0.8deg]' },
  ]

  return (
    <>
      <PatchNotesModal />

      {/* ── HERO ────────────────────────────────────────────────────────── */}
      <header className="relative overflow-hidden border-b-4 border-[var(--gg-edge)] bg-[#140B20]">
        {banner && (
          <span
            aria-hidden
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url('${banner}')` }}
          />
        )}
        <GGScrim from="rgb(11 7 19 / 0.4)" to="rgb(11 7 19 / 0.88)" />
        <GGDotWash />

        <GGSticker art="butterfly" rotate={-10} float={4.2} className="absolute left-[2.5%] top-[12%] w-[clamp(4rem,8vw,7.25rem)]" />
        <GGSticker art="blobLaughing" rotate={-6} float={4.4} delay={0.3} className="absolute right-[13%] top-[10%] w-[clamp(5rem,10vw,9.4rem)]" />
        <GGSticker art="star" rotate={12} float={3.6} delay={0.6} className="absolute bottom-[14%] right-[24%] hidden w-[clamp(3rem,5vw,4.5rem)] opacity-90 lg:block" />
        <GGSticker art="sparkleWhite" float={3} className="absolute left-[44%] top-[12%] w-[34px] opacity-80" />

        <div className="relative mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-10 px-5 py-13 sm:px-[clamp(1.25rem,4vw,2.75rem)]">
          <div className="flex max-w-[600px] flex-col items-start gap-4">
            {user ? (
              <>
                <GGChip tone="lime" tilt className="shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.35)]">
                  <span className="h-2 w-2 rounded-full bg-[#141118]" style={{ animation: 'ggpulse 1.6s infinite' }} />
                  Ranking #{rank}
                </GGChip>
                <GGHeading level={1} className="m-0 text-white" style={{ textShadow: '4px 4px 0 var(--gg-purple)' }}>
                  Cześć, <span className="text-[var(--gg-yellow)]">{user.username.toUpperCase()}</span>!
                </GGHeading>
              </>
            ) : (
              <>
                <GGChip tone="lime" tilt className="shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.35)]">
                  <span className="h-2 w-2 rounded-full bg-[#141118]" style={{ animation: 'ggpulse 1.6s infinite' }} />
                  Otwarta beta
                </GGChip>
                <GGHeading level={1} className="m-0 text-white" style={{ textShadow: '4px 4px 0 var(--gg-purple)' }}>
                  Witaj w <span className="text-[var(--gg-yellow)]">Górka Guesser</span>!
                </GGHeading>
              </>
            )}

            <p
              className="m-0 font-ui text-[17px] leading-relaxed text-[#FBEFFF]"
              style={{ textShadow: '0 2px 0 rgb(0 0 0 / 0.4)' }}
            >
              Zgadnij, gdzie w szkole zostało zrobione to zdjęcie.
            </p>

            <div className="mt-1 flex flex-wrap gap-4">
              <GGButton as={Link} href="/game" size="lg">
                Graj solo
              </GGButton>
              <GGButton as={Link} href="/versus" variant="spray" size="lg">
                Versus
              </GGButton>
            </div>

            {/* Below `md` the XP dial is dropped for the design's mobile
                barber-pole meter, so progress never disappears entirely. */}
            {user && xp && (
              <div className="flex w-full max-w-sm flex-col gap-1.5 md:hidden">
                <div className="flex justify-between font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#CDB9F2]">
                  <span>LVL {user.level}</span>
                  <span>
                    {nf(xp.current)} / {nf(xp.needed)} XP
                  </span>
                </div>
                <GGXPBar percent={xp.pct} />
              </div>
            )}

            {user && rank !== null && <HomeHero username={user.username} rank={rank} />}

            {!user && (
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/login"
                  className="gg-chrome inline-flex items-center px-6 py-3 font-display text-[15px] uppercase tracking-[2px] no-underline"
                >
                  Zaloguj się
                </Link>
              </div>
            )}
          </div>

          {/* XP ring */}
          {user && xp && (
            <div className="hidden shrink-0 flex-col items-center gap-3 md:flex">
              <GGXPRing level={user.level} percent={xp.pct} />
              <GGChip tone="cream" className="rotate-[1.5deg] shadow-[3px_3px_0_rgb(0_0_0_/_0.4)]">
                {nf(xp.current)} / {nf(xp.needed)} XP
              </GGChip>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto flex max-w-[1180px] flex-col gap-9 px-4 pb-24 pt-9 sm:px-[clamp(1rem,4vw,2.5rem)]">

        {/* ── STAT TILES ─────────────────────────────────────────────────── */}
        {user ? (
          /* The design rails these tiles sideways on a phone and lets them
             wrap once there is room. */
          <div className="-mx-4 flex gap-3.5 overflow-x-auto px-4 py-1.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:py-0">
            {[
              { key: 'level', icon: ggIcon('nature', 'star'), value: user.level, label: 'Poziom', tone: 'text-[#B18FE0]', tilt: 'l' as const },
              { key: 'coins', icon: ggArt('coin'), value: nf(user.coins), label: 'Monety +', tone: 'text-[var(--gg-yellow)]', tilt: 'r' as const, href: '/earn' },
              { key: 'gems', icon: ggArt('gem'), value: nf(user.gems), label: 'Gemy +', tone: 'text-[var(--gg-cyan)]', tilt: 'l' as const, href: '/earn' },
              { key: 'games', icon: ggIcon('fun', 'dice'), value: nf(user.gamesPlayed), label: 'Gier', tone: 'text-[var(--gg-ink)]', tilt: 'r' as const },
              { key: 'score', icon: ggIcon('fun', 'trophy'), value: nf(user.totalScore), label: 'Łączny wynik', tone: 'text-[var(--gg-lime)]', tilt: 'l' as const },
            ].map(({ key, icon, value, label, tone, tilt, href }) => {
              const body = (
                <GGStat
                  icon={
                    icon ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={icon} alt="" aria-hidden draggable={false} className="w-11 flex-none" />
                    ) : null
                  }
                  value={value}
                  label={label}
                  valueClassName={tone}
                />
              )
              return href ? (
                <GGSurface
                  key={key}
                  as={Link}
                  tilt={tilt}
                  interactive
                  href={href}
                  title="Zdobywaj więcej"
                  className="min-w-[170px] flex-1 px-4 py-3 no-underline"
                >
                  {body}
                </GGSurface>
              ) : (
                <GGSurface key={key} tilt={tilt} className="min-w-[170px] flex-1 px-4 py-3">
                  {body}
                </GGSurface>
              )
            })}
          </div>
        ) : (
          <GGSurface as={Link} tilt="l" interactive href="/login" className="flex w-fit items-center gap-3.5 px-5 py-3.5 no-underline">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ggIcon('emoji', 'pointing-hand')} alt="" aria-hidden draggable={false} className="w-16 flex-none -rotate-12" />
            <span>
              <span className="block font-ui text-[15px] font-bold text-[var(--gg-ink)]">
                Zaloguj się, by śledzić postępy
              </span>
              <span className="gg-meta mt-0.5 block">Zdobywaj XP, monety i rankingi</span>
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ggIcon('ui', 'arrow-right')} alt="" aria-hidden draggable={false} className="w-11 flex-none" />
          </GGSurface>
        )}

        {/* ── GAME MODES ─────────────────────────────────────────────────── */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-5">
          <ModeCard
            href="/game"
            title="Solo"
            blurb="5 rund · Zdobywaj XP i monety"
            bg={ggArt('bgSolo')}
            titleShadow="3px 3px 0 var(--gg-pink-deep)"
            ctaTone="yellow"
            tilt="-rotate-[0.4deg] hover:-translate-x-0.5 hover:-translate-y-1"
            sticker={
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ggIcon('nature', 'map-pin')}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="pointer-events-none absolute right-4 top-4 w-[74px]"
                  style={{ animation: 'ggfloat 3.8s ease-in-out infinite', filter: 'drop-shadow(4px 6px 0 rgb(0 0 0 / 0.35))' }}
                />
                <GGSticker art="blobIdle" className="absolute bottom-3 right-4 w-[110px]" />
              </>
            }
          />
          <ModeCard
            href="/versus"
            title="Versus"
            blurb="Multiplayer · Do 10 graczy · Na żywo"
            bg={ggArt('bgVersus')}
            titleShadow="3px 3px 0 var(--gg-purple)"
            ctaTone="purple"
            tilt="rotate-[0.4deg] hover:-translate-x-0.5 hover:-translate-y-1"
            sticker={<GGSticker art="vs" rotate={-8} float={4.4} delay={0.5} className="absolute right-3.5 top-3.5 w-[112px]" />}
          />
        </div>

        {/* ── QUICK LINKS ────────────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center gap-3">
          {quickLinks.map(({ href, icon, label, tilt }) => (
            <Link
              key={href}
              href={href}
              className={`inline-flex items-center gap-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-3.5 py-2.5 font-ui text-[13px] font-bold uppercase tracking-[0.5px] text-[var(--gg-ink)] no-underline shadow-[3px_3px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-[3px] ${tilt}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={icon} alt="" aria-hidden draggable={false} className="w-6" />
              {label}
            </Link>
          ))}
          {session?.user?.isAdmin && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 border-2 border-dashed border-[var(--gg-sketch)] px-3.5 py-2.5 font-ui text-[13px] font-bold uppercase tracking-[0.5px] text-[var(--gg-muted)] no-underline transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('ui', 'gear')} alt="" aria-hidden draggable={false} className="w-6" />
              Panel admina
            </Link>
          )}
        </div>

        {/* ── AD ─────────────────────────────────────────────────────────────
            AdSense policy: the unit is only allowed here because a signed-in
            home page carries real content around it (stat tiles, mode cover
            cards, quick links). Signed out, `user` is null, this page is a
            promo shell and no ad may be served — hence `hasContent`. It also
            renders no frame, no label and no reserved box when it does not
            fill; see components/ads/AdBanner.tsx before changing this. */}
        <AdBanner
          slot={adSlot('homeDashboard')}
          format="horizontal"
          surface="home-dashboard"
          hasContent={Boolean(user)}
          className="w-full"
        />
      </main>

      <Footer />
    </>
  )
}
