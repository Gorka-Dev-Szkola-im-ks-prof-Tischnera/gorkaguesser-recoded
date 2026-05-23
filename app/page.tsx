import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import Link from 'next/link'
import Image from 'next/image'
import { MapPin, Trophy, Swords, ShoppingBag } from 'lucide-react'
import Footer from '@/components/Footer'

export default async function RootPage() {
  const session = await auth()
  if (session) redirect('/home')

  return (
    <div className="min-h-screen flex flex-col">
      <section className="relative overflow-hidden flex items-center min-h-[600px]">
        <div className="absolute inset-0">
          <Image
            src="/banners/bacground_banner_main.png"
            alt=""
            fill
            sizes="100vw"
            className="object-cover"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/85 to-slate-950/40" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-slate-950/50" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-4 py-24 flex flex-col gap-7 max-w-2xl">
          <div className="flex items-center gap-3">
            <Image
              src="/logo/GG_Logo_Notxt_nobg.png"
              alt="GórkaGuesser"
              width={52}
              height={52}
              className="object-contain"
            />
            <span className="text-2xl font-extrabold tracking-tight text-white">
              Górka<span className="text-violet-400">Guesser</span>
            </span>
          </div>

          <h1 className="text-5xl sm:text-6xl font-extrabold tracking-tight text-slate-50 leading-tight">
            Zgadnij gdzie<br />zostało zrobione<br />to <span className="text-indigo-400">zdjęcie</span>.
          </h1>

          <p className="text-lg text-slate-300 max-w-md leading-relaxed">
            Przeglądaj panoramy szkoły i wskaż na planie gdzie zostały wykonane. Zdobywaj punkty, rywalizuj z innymi i odkrywaj wszystkie zakamarki Górki.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/guest-game"
              className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl transition-all hover:scale-105 active:scale-95 shadow-lg shadow-indigo-900/40"
            >
              Graj teraz <span aria-hidden>→</span>
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-6 py-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold rounded-xl transition-colors"
            >
              Zarejestruj się
            </Link>
            <Link
              href="/login"
              className="text-sm text-slate-400 hover:text-slate-200 font-medium transition-colors"
            >
              Masz konto? Zaloguj się →
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-slate-950 border-t border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: MapPin,
              title: 'Panoramy 360°',
              desc: 'Eksploruj każdy zakątek szkoły w trybie panoramicznym i szukaj wskazówek.',
              color: 'text-indigo-400',
              bg: 'bg-indigo-500/10',
              href: '/guest-game',
            },
            {
              icon: Trophy,
              title: 'Ranking',
              desc: 'Walcz o pierwsze miejsce w globalnym rankingu i zbieraj nagrody za poziomy.',
              color: 'text-amber-400',
              bg: 'bg-amber-500/10',
              href: '/leaderboard',
            },
            {
              icon: Swords,
              title: 'Tryb Versus',
              desc: 'Rywalizuj z innymi graczami w czasie rzeczywistym w trybie na żywo.',
              color: 'text-rose-400',
              bg: 'bg-rose-500/10',
              href: '/versus',
            },
            {
              icon: ShoppingBag,
              title: 'Sklep',
              desc: 'Zdobywaj monety i gemy, personalizuj profil ramkami, motywami i tytułami.',
              color: 'text-violet-400',
              bg: 'bg-violet-500/10',
              href: '/shop',
            },
          ].map(({ icon: Icon, title, desc, color, bg, href }) => (
            <Link
              key={title}
              href={href}
              className="flex flex-col gap-3 p-5 rounded-2xl border border-slate-800 bg-slate-900/50 transition-all hover:border-slate-700 hover:bg-slate-900 hover:scale-[1.02]"
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${bg}`}>
                <Icon className={`h-5 w-5 ${color}`} />
              </div>
              <h3 className="font-semibold text-slate-100">{title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  )
}
