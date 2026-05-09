import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import Link from 'next/link'
import Image from 'next/image'
import { MapPin, Swords, Trophy, ShoppingBag, Gift, Settings, ArrowRight, Plus, UserPlus, LogIn } from 'lucide-react'
import { xpProgress } from '@/lib/levelUtils'
import Footer from '@/components/Footer'
import HomeHero from '@/components/HomeHero'
import PatchNotesModal from '@/components/PatchNotesModal'
import AdBanner from '@/components/ads/AdBanner'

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

  const RADIUS = 44
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS
  const strokeOffset = xp ? CIRCUMFERENCE * (1 - xp.pct / 100) : CIRCUMFERENCE

  return (
    <>
    <PatchNotesModal />
    <div className="min-h-screen">

      {/* ── HERO ── */}
      <div className="relative overflow-hidden min-h-[300px] flex items-center">
        <div className="absolute inset-0">
          <Image src="/banners/bacground_banner_main.png" alt="" fill sizes="100vw" className="object-cover" priority />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/85 to-slate-950/30" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-slate-950/50" />
        </div>

        <div className="relative z-10 mx-auto max-w-6xl w-full px-4 py-12 flex items-center justify-between gap-8">
          {/* Text */}
          <div className="space-y-4 max-w-lg">
            {user ? (
              <>
                <div className="inline-flex items-center gap-2 bg-indigo-500/20 border border-indigo-500/30 rounded-full px-3 py-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
                  <span className="text-xs font-semibold text-indigo-300">Ranking #{rank}</span>
                </div>
                <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-50">
                  Cześć, <span className="text-indigo-400">{user.username}</span>!
                </h1>
                <p className="text-slate-300 text-lg">
                  Zgadnij gdzie w szkole zostało zrobione to zdjęcie.
                </p>
                <HomeHero username={user.username} rank={rank!} />
              </>
            ) : (
              <>
                <div className="inline-flex items-center gap-2 bg-indigo-500/20 border border-indigo-500/30 rounded-full px-3 py-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
                  <span className="text-xs font-semibold text-indigo-300">Otwarta Beta</span>
                </div>
                <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-50">
                  Witaj w <span className="text-indigo-400">GórkaGuesser</span>!
                </h1>
                <p className="text-slate-300 text-lg">
                  Zgadnij gdzie w szkole zostało zrobione to zdjęcie.
                </p>
                <div className="flex gap-3 pt-1">
                  <Link href="/login" className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-4 py-2 rounded-xl text-sm transition-colors">
                    <LogIn className="h-4 w-4" /> Zaloguj się
                  </Link>
                  <Link href="/register" className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold px-4 py-2 rounded-xl text-sm transition-colors">
                    Zarejestruj się
                  </Link>
                </div>
              </>
            )}
          </div>

          {/* XP ring (desktop, authenticated only) */}
          {user && xp && (
            <div className="hidden md:flex flex-col items-center gap-2 shrink-0">
              <div className="relative w-36 h-36">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r={RADIUS} fill="none" stroke="rgb(30 41 59)" strokeWidth="7" />
                  <circle
                    cx="50" cy="50" r={RADIUS} fill="none"
                    stroke="rgb(99 102 241)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={CIRCUMFERENCE}
                    strokeDashoffset={strokeOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-black text-slate-50">{user.level}</span>
                  <span className="text-xs text-slate-400 font-medium -mt-0.5">poziom</span>
                </div>
              </div>
              <p className="text-xs text-slate-400 text-center">{xp.current} / {xp.needed} XP</p>
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8 space-y-8">

        {/* ── STATS STRIP ── */}
        {user ? (
          <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[
              { iconSrc: '/icons/Level_Star.png',      label: 'Poziom',       value: user.level,                       color: 'text-indigo-400' },
              { iconSrc: '/icons/Coins_money.png',     label: 'Monety',       value: user.coins.toLocaleString(),      color: 'text-amber-400',  href: '/earn' },
              { iconSrc: '/icons/Diamond_Gems.png',    label: 'Gemy',         value: user.gems,                        color: 'text-cyan-400',   href: '/earn' },
              { iconSrc: '/icons/Controler_Games.png', label: 'Gier',         value: user.gamesPlayed,                 color: 'text-slate-200' },
              { iconSrc: '/icons/Trophy_Score.png',    label: 'Łączny wynik', value: user.totalScore.toLocaleString(), color: 'text-emerald-400' },
            ].map(({ iconSrc, label, value, color, href }) => {
              const inner = (
                <>
                  <Image src={iconSrc} alt={label} width={32} height={32} className="w-8 h-8 object-contain" />
                  <div>
                    <div className={`flex items-center gap-1 font-bold text-lg leading-none ${color}`}>
                      {value}
                      {href && <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-[1rem] group-hover:opacity-100 transition-all duration-150 text-base font-bold leading-none">+</span>}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{label}</p>
                  </div>
                </>
              )
              const cls = `flex items-center gap-3 bg-slate-900 rounded-xl px-4 py-3 shrink-0 border border-slate-800/60${href ? ' group hover:border-slate-700 hover:bg-slate-800/80 transition-colors cursor-pointer' : ''}`
              return href ? (
                <Link key={label} href={href} className={cls} title="Zdobywaj więcej">{inner}</Link>
              ) : (
                <div key={label} className={cls}>{inner}</div>
              )
            })}
          </div>
        ) : (
          <Link href="/login" className="flex items-center gap-3 bg-slate-900 border border-slate-800/60 hover:border-indigo-500/40 hover:bg-slate-800/80 rounded-xl px-4 py-3 transition-colors group w-fit">
            <LogIn className="h-5 w-5 text-indigo-400" />
            <div>
              <p className="text-sm font-semibold text-slate-200">Zaloguj się, by śledzić postępy</p>
              <p className="text-xs text-slate-500">Zdobywaj XP, monety i rankingi</p>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-500 group-hover:text-indigo-400 transition-colors ml-1" />
          </Link>
        )}

        {/* ── GAME MODE CARDS ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* Solo */}
          <Link
            href="/game"
            className="group relative overflow-hidden rounded-2xl min-h-[220px] flex flex-col justify-end p-6 hover:-translate-y-1 transition-all duration-300 hover:shadow-2xl hover:shadow-indigo-500/10"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-950 via-indigo-900/60 to-slate-900" />
            <div className="absolute inset-0 opacity-[0.12] group-hover:opacity-[0.2] transition-opacity duration-300">
              <Image src="/banners/solo_bacground.png" alt="" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent" />
            <div className="absolute top-0 right-0 w-56 h-56 bg-indigo-500/10 rounded-full blur-3xl" />
            <div className="relative z-10 space-y-3">
              <div className="w-12 h-12 bg-indigo-500/20 rounded-xl flex items-center justify-center border border-indigo-500/30">
                <MapPin className="h-6 w-6 text-indigo-400" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white">Solo</h2>
                <p className="text-slate-400 text-sm">5 rund · Zdobywaj XP i monety</p>
              </div>
              <div className="inline-flex items-center gap-2 text-indigo-400 text-sm font-semibold group-hover:gap-3 transition-all duration-200">
                Zagraj <ArrowRight className="h-4 w-4" />
              </div>
            </div>
          </Link>

          {/* Versus */}
          <Link
            href="/versus"
            className="group relative overflow-hidden rounded-2xl min-h-[220px] flex flex-col justify-end p-6 hover:-translate-y-1 transition-all duration-300 hover:shadow-2xl hover:shadow-violet-500/10"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-violet-950 via-violet-900/60 to-slate-900" />
            <div className="absolute inset-0 opacity-[0.12] group-hover:opacity-[0.2] transition-opacity duration-300">
              <Image src="/banners/versus_background.png" alt="" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent" />
            <div className="absolute top-0 right-0 w-56 h-56 bg-violet-500/10 rounded-full blur-3xl" />
            <div className="relative z-10 space-y-3">
              <div className="w-12 h-12 bg-violet-500/20 rounded-xl flex items-center justify-center border border-violet-500/30">
                <Swords className="h-6 w-6 text-violet-400" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white">Versus</h2>
                <p className="text-slate-400 text-sm">Multiplayer · Do 10 graczy · Na żywo</p>
              </div>
              <div className="inline-flex items-center gap-2 text-violet-400 text-sm font-semibold group-hover:gap-3 transition-all duration-200">
                Zagraj <ArrowRight className="h-4 w-4" />
              </div>
            </div>
          </Link>
        </div>

        {/* ── QUICK LINKS ── */}
        <div className="flex flex-wrap gap-2">
          {[
            { href: '/leaderboard', icon: Trophy, label: 'Ranking', color: 'text-amber-400' },
            { href: '/shop', icon: ShoppingBag, label: 'Sklep', color: 'text-indigo-400' },
            { href: '/level-rewards', icon: Gift, label: 'Nagrody', color: 'text-emerald-400' },
            ...(session ? [
              { href: '/referrals', icon: UserPlus, label: 'Zaproś znajomych', color: 'text-amber-400' },
            ] : []),
            { href: '/submit-location', icon: Plus, label: 'Dodaj lokację', color: 'text-emerald-400' },
            ...(session?.user?.isAdmin
              ? [{ href: '/admin', icon: Settings, label: 'Panel admina', color: 'text-slate-400' }]
              : []),
          ].map(({ href, icon: Icon, label, color }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-800/60 hover:border-slate-700 rounded-xl px-4 py-2 text-sm font-medium text-slate-300 transition-all"
            >
              <Icon className={`h-4 w-4 ${color}`} />
              {label}
            </Link>
          ))}
        </div>

      </div>

      {/* ── BANNER AD ── in-flow, between quick links and footer */}
      <div className="mx-auto max-w-6xl px-4 py-4 flex flex-col items-center gap-1">
        <span className="text-[10px] font-medium text-slate-700 uppercase tracking-widest self-start">Reklama</span>
        <AdBanner slot="HOME_LEADERBOARD_SLOT" format="horizontal" className="w-full" />
      </div>

    </div>
    <Footer />
    </>
  )
}
