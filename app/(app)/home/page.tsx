import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { MapPin, Swords, Trophy, ShoppingBag, Gift, Settings, ArrowRight, Gamepad2, Plus } from 'lucide-react'
import { xpProgress } from '@/lib/levelUtils'

export default async function HomePage() {
  const session = await auth()
  if (!session) redirect('/login')

  const user = await prisma.user.findUnique({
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
  if (!user) redirect('/login')

  const xp = xpProgress(user.level, user.experience)
  const rank = (await prisma.user.count({ where: { level: { gt: user.level } } })) + 1

  const RADIUS = 44
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS
  const strokeOffset = CIRCUMFERENCE * (1 - xp.pct / 100)

  return (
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
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/game"
                className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-6 py-2.5 rounded-xl transition-all duration-200 shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:-translate-y-0.5"
              >
                <Gamepad2 className="h-4 w-4" />
                Zagraj teraz
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/versus"
                className="inline-flex items-center gap-2 bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-semibold px-6 py-2.5 rounded-xl transition-all duration-200 border border-slate-700 hover:border-slate-600 backdrop-blur-sm"
              >
                <Swords className="h-4 w-4 text-violet-400" />
                Versus
              </Link>
            </div>
          </div>

          {/* XP ring (desktop) */}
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
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8 space-y-8">

        {/* ── STATS STRIP ── */}
        <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[
            { iconSrc: '/icons/Level_Star.png',      label: 'Poziom',       value: user.level,                       color: 'text-indigo-400' },
            { iconSrc: '/icons/Coins_money.png',     label: 'Monety',       value: user.coins.toLocaleString(),      color: 'text-amber-400' },
            { iconSrc: '/icons/Diamond_Gems.png',    label: 'Gemy',         value: user.gems,                        color: 'text-cyan-400' },
            { iconSrc: '/icons/Controler_Games.png', label: 'Gier',         value: user.gamesPlayed,                 color: 'text-slate-200' },
            { iconSrc: '/icons/Trophy_Score.png',    label: 'Łączny wynik', value: user.totalScore.toLocaleString(), color: 'text-emerald-400' },
          ].map(({ iconSrc, label, value, color }) => (
            <div
              key={label}
              className="flex items-center gap-3 bg-slate-900 rounded-xl px-4 py-3 shrink-0 border border-slate-800/60"
            >
              <Image src={iconSrc} alt={label} width={32} height={32} className="w-8 h-8 object-contain" />
              <div>
                <p className={`font-bold text-lg leading-none ${color}`}>{value}</p>
                <p className="text-xs text-slate-500 mt-0.5">{label}</p>
              </div>
            </div>
          ))}
        </div>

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
            { href: '/submit-location', icon: Plus, label: 'Dodaj lokację', color: 'text-emerald-400' },
            ...(session.user.isAdmin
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

      {/* Footer */}
      <div className="border-t border-slate-800/40 mt-8">
        <div className="mx-auto max-w-6xl px-4 py-4 flex gap-4 text-xs text-slate-600">
          <Link href="/terms" className="hover:text-slate-400 transition-colors">Warunki korzystania</Link>
          <Link href="/privacy" className="hover:text-slate-400 transition-colors">Polityka prywatności</Link>
        </div>
      </div>

    </div>
  )
}
