import Link from 'next/link'
import Image from 'next/image'
import { MessageCircle, Trophy, ShoppingBag, Gift, Home, User, Mail } from 'lucide-react'

const NAV_LINKS = [
  { href: '/home', label: 'Główna', icon: Home },
  { href: '/leaderboard', label: 'Ranking', icon: Trophy },
  { href: '/shop', label: 'Sklep', icon: ShoppingBag },
  { href: '/level-rewards', label: 'Nagrody', icon: Gift },
  { href: '/profile', label: 'Profil', icon: User },
]

const INFO_LINKS = [
  { href: '/contact', label: 'Kontakt' },
  { href: '/regulamin', label: 'Regulamin' },
  { href: '/terms', label: 'Warunki korzystania' },
  { href: '/privacy', label: 'Polityka prywatności' },
]

export default function Footer() {
  return (
    <footer className="bg-slate-900 border-t border-slate-800 mt-16">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

          {/* Brand column */}
          <div className="flex flex-col gap-3">
            <Link href="/home" className="flex items-center gap-2.5 group w-fit">
              <Image
                src="/logo/GG_Logo_Notxt_nobg.png"
                alt="GórkaGuesser"
                width={32}
                height={32}
                className="object-contain"
              />
              <span className="font-bold text-lg text-white tracking-tight">
                Górka<span className="text-violet-400">Guesser</span>
              </span>
            </Link>
            <p className="text-sm text-slate-400 leading-relaxed max-w-xs">
              Zgaduj lokalizacje. Zdobywaj punkty.<br />
              Rządź rankingiem.
            </p>
            <p className="text-xs text-slate-600">
              Gra dla miłośników Szkoły Górki.
            </p>
          </div>

          {/* Navigation column */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">
              Nawigacja
            </h3>
            <ul className="flex flex-col gap-1.5">
              {NAV_LINKS.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors group"
                  >
                    <Icon className="w-3.5 h-3.5 text-slate-600 group-hover:text-violet-400 transition-colors" />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Info column */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">
              Informacje
            </h3>
            <ul className="flex flex-col gap-1.5 mb-5">
              {INFO_LINKS.map(({ href, label }) => (
                <li key={label}>
                  <Link
                    href={href}
                    className="text-sm text-slate-400 hover:text-white transition-colors"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>

            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2.5">
              Społeczność
            </h3>
            <div className="flex items-center gap-2.5">
              <a
                href="#"
                aria-label="Discord"
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-indigo-600 flex items-center justify-center transition-colors group"
              >
                <MessageCircle className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
              </a>
              <a
                href="/contact"
                aria-label="Kontakt"
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-violet-600 flex items-center justify-center transition-colors group"
              >
                <Mail className="w-4 h-4 text-slate-400 group-hover:text-white transition-colors" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Image
              src="/logo/GG_Logo_Notxt_nobg.png"
              alt="GórkaGuesser"
              width={18}
              height={18}
              className="object-contain opacity-50"
            />
            <p className="text-xs text-slate-600">
              © {new Date().getFullYear()} GórkaGuesser. Wszelkie prawa zastrzeżone.
            </p>
          </div>
          <p className="text-xs text-slate-700">
            Zbudowane z ❤️ dla Szkoły Górki
          </p>
        </div>
      </div>
    </footer>
  )
}
