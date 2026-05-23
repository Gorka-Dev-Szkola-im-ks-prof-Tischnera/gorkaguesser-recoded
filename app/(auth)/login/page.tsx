'use client'

import { Suspense, useState, useEffect } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { toast } from 'sonner'
import { Eye, EyeOff, Loader2, MapPin, Swords, Trophy, User, Lock, Sparkles, UserX, XCircle, ChevronDown, ChevronUp, Info, ArrowLeft } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

const SHOW_BETA_NOTICE = false

const FEATURES = [
  { icon: MapPin, label: '5 rund' },
  { icon: Swords, label: 'Tryb Versus' },
  { icon: Trophy, label: 'Ranking' },
]

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  )
}

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [guestModal, setGuestModal] = useState(false)
  const [privacyModal, setPrivacyModal] = useState(false)
  const [betaExpanded, setBetaExpanded] = useState(false)

  useEffect(() => {
    if (searchParams.get('verified') === '1') {
      toast.success('E-mail zweryfikowany! Możesz się teraz zalogować.')
    }
  }, [searchParams])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setLoading(true)
    try {
      const result = await signIn('credentials', {
        username: data.get('username'),
        password: data.get('password'),
        redirect: false,
      })
      if (result?.error) {
        toast.error('Nieprawidłowa nazwa użytkownika lub hasło')
      } else {
        const raw = searchParams.get('callbackUrl') ?? '/'
        // Only follow same-origin relative paths to prevent open redirects
        const destination = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/'
        router.push(destination)
        router.refresh()
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-slate-950">

      {/* Back to home (accessible without an account) */}
      <Link
        href="/"
        className="absolute top-4 left-4 z-30 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900/70 hover:bg-slate-800 border border-slate-700/60 text-slate-300 hover:text-white text-sm font-medium backdrop-blur-sm transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Strona główna
      </Link>

      {/* ── LEFT PORTAL PANEL (desktop only) ── */}
      <div className="hidden lg:flex lg:relative lg:w-[55%] overflow-hidden">
        {/* Background panorama with Ken Burns */}
        <div className="absolute inset-0 scale-[1.05] animate-[kenBurns_8s_ease-out_forwards]">
          <Image
            src="/logo/Logo_banner_logging.png"
            alt="Korytarz szkolny"
            fill
            className="object-cover"
            priority
          />
        </div>

        {/* Dark gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950/90 via-slate-950/60 to-slate-950/80" />

        {/* Indigo glow behind logo */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-80 h-80 bg-indigo-600/10 rounded-full blur-3xl" />
        </div>

        {/* Content */}
        <div className="relative z-10 flex flex-col items-center justify-center w-full px-12 text-center">
          <Image
            src="/logo/GG_Logo_text_below.png"
            alt="GórkaGuesser"
            width={220}
            height={220}
            className="object-contain mb-6 drop-shadow-2xl"
            priority
          />
          <p className="text-slate-300 text-lg italic mb-12 leading-relaxed">
            Ile wiesz o swojej szkole?
          </p>

          {/* Feature pills */}
          <div className="flex gap-3">
            {FEATURES.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center gap-1.5 bg-slate-800/70 backdrop-blur-sm border border-slate-700/50 text-slate-300 text-xs font-medium px-3 py-1.5 rounded-full"
              >
                <Icon className="h-3 w-3 text-indigo-400" />
                {label}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── RIGHT FORM PANEL ── */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 lg:px-16 bg-slate-950 relative">
        {/* Top accent line (desktop) */}
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-transparent hidden lg:block" />

        {/* Very subtle panorama bg texture (mobile only) */}
        <div className="absolute inset-0 lg:hidden opacity-[0.06] pointer-events-none">
          <Image src="/logo/Logo_banner_logging.png" alt="" fill className="object-cover" />
        </div>

        {/* Dot grid texture */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.035] pointer-events-none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="login-dots" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="1.5" cy="1.5" r="1.5" fill="white" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#login-dots)" />
        </svg>

        {/* Corner glow */}
        <div className="absolute bottom-0 right-0 w-64 h-64 bg-indigo-600/5 rounded-full blur-3xl pointer-events-none" />

        <motion.div
          className="relative w-full max-w-sm"
          initial={{ x: 40, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.45, ease: [0.25, 0.1, 0.25, 1] }}
        >
          {/* Mobile logo */}
          <motion.div
            className="flex flex-col items-center mb-8 lg:hidden"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <Image
              src="/logo/GG_Logo_Notxt_nobg.png"
              alt="GórkaGuesser"
              width={56}
              height={56}
              className="object-contain mb-2"
            />
            <span className="text-indigo-400 font-bold text-lg tracking-tight">GórkaGuesser</span>
          </motion.div>

          {/* Heading */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
          >
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-3xl font-bold text-slate-50">Zaloguj się</h1>
              <Sparkles className="h-5 w-5 text-indigo-400 mb-0.5 shrink-0" />
            </div>
            <p className="text-slate-400 text-sm mb-8">Witaj z powrotem</p>
          </motion.div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Username */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.18 }}
              className="space-y-1.5"
            >
              <label htmlFor="username" className="text-sm font-medium text-slate-300">
                Nazwa użytkownika
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none" />
                <input
                  id="username"
                  name="username"
                  required
                  autoComplete="username"
                  autoFocus
                  className="w-full h-11 rounded-lg bg-slate-900 border border-slate-700/60 pl-10 pr-4 text-sm text-slate-50 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all duration-200"
                />
              </div>
            </motion.div>

            {/* Password */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.25 }}
              className="space-y-1.5"
            >
              <label htmlFor="password" className="text-sm font-medium text-slate-300">
                Hasło
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  className="w-full h-11 rounded-lg bg-slate-900 border border-slate-700/60 pl-10 pr-11 text-sm text-slate-50 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all duration-200"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </motion.div>

            {/* Submit */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.32 }}
              className="pt-1 space-y-2"
            >
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-lg shadow-indigo-500/20 hover:shadow-indigo-500/30 transition-all duration-200 flex items-center justify-center gap-2"
              >
                {loading ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Logowanie…</>
              ) : (
                <><Lock className="h-4 w-4" /> Zaloguj się</>
              )}
              </button>
              <div className="text-right">
                <Link href="/forgot-password" className="text-xs text-slate-500 hover:text-indigo-400 transition-colors">
                  Zapomniałem hasła
                </Link>
              </div>
            </motion.div>
          </form>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.37 }}
            className="pt-2"
          >
            <button
              type="button"
              onClick={() => setGuestModal(true)}
              className="w-full text-slate-500 hover:text-slate-300 text-sm py-2 transition-colors"
            >
              Zagraj jako gość →
            </button>
          </motion.div>

          <motion.p
            className="mt-2 text-center text-sm text-slate-500"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.4 }}
          >
            Nie masz konta?{' '}
            <Link href="/register" className="text-indigo-400 hover:text-indigo-300 font-medium transition-colors">
              Zarejestruj się
            </Link>
          </motion.p>
          <div className="flex gap-4 text-xs text-slate-600 justify-center mb-2">
            <Link href="/terms" className="hover:text-slate-400 transition-colors">Warunki korzystania</Link>
            <button onClick={() => setPrivacyModal(true)} className="hover:text-slate-400 transition-colors">Polityka prywatności</button>
          </div>

          {/* ── BETA NOTICE — remove by setting SHOW_BETA_NOTICE = false ── */}
          {SHOW_BETA_NOTICE && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.5 }}
              className="mt-2"
            >
              <button
                onClick={() => setBetaExpanded((v) => !v)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-violet-500/10 border border-violet-500/25 text-violet-400 text-xs font-medium hover:bg-violet-500/15 transition-colors"
              >
                <Info className="h-3.5 w-3.5 shrink-0" />
                <span className="flex-1 text-left">Jesteś w Otwartej Becie</span>
                {betaExpanded ? <ChevronUp className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
              </button>
              <AnimatePresence>
                {betaExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="px-3 pt-2 pb-3 text-xs text-slate-400 space-y-2 leading-relaxed border border-t-0 border-violet-500/20 rounded-b-lg bg-violet-500/5">
                      <p>Jeszcze nie ma Discorda i nie wszystko działa w 100%.</p>
                      <p>Pełne wydanie zostanie ogłoszone w szkole — prawdopodobnie w tym samym miejscu, gdzie znalazłeś naklejkę lub plakat!</p>
                      <p className="text-violet-400/80">Dziękujemy za odwiedziny! Twój feedback jest dla nas bardzo ważny — napisz do nas w zakładce <span className="font-semibold">Kontakt</span>. 🙌</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </motion.div>
      </div>

      {/* Guest mode modal */}
      <AnimatePresence>
        {guestModal && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm px-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setGuestModal(false)}
          >
            <motion.div
              className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-6 space-y-5"
              initial={{ scale: 0.95, opacity: 0, y: 8 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 8 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-col items-center text-center gap-2">
                <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center">
                  <UserX className="h-5 w-5 text-slate-400" />
                </div>
                <h2 className="text-slate-50 font-bold text-lg">Tryb gościa</h2>
                <p className="text-slate-400 text-sm">Możesz grać bez konta, ale pamiętaj:</p>
              </div>

              <ul className="space-y-2">
                {[
                  'Wyniki nie będą zapisane',
                  'Nie trafisz do rankingu',
                  'Nie zdobędziesz XP ani monet',
                  'Nie możesz dodawać lokacji',
                  'Nie możesz pisać na czacie (tryb versus)',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-slate-400">
                    <XCircle className="h-4 w-4 text-rose-400 mt-0.5 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  onClick={() => router.push('/guest-game')}
                  className="w-full h-11 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-colors"
                >
                  Okej, rozumiem!
                </button>
                <button
                  onClick={() => setGuestModal(false)}
                  className="w-full h-11 rounded-lg border border-slate-700 text-slate-400 hover:text-slate-200 hover:border-slate-600 text-sm transition-colors"
                >
                  ← Powrót
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Privacy policy modal */}
      <AnimatePresence>
        {privacyModal && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm px-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPrivacyModal(false)}
          >
            <motion.div
              className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 max-h-[80vh] overflow-y-auto space-y-5"
              initial={{ scale: 0.95, opacity: 0, y: 8 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 8 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-slate-50 font-bold text-lg">Polityka prywatności</h2>
                <button onClick={() => setPrivacyModal(false)} className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-colors">
                  <XCircle className="h-4 w-4" />
                </button>
              </div>
              <p className="text-slate-500 text-xs">Ostatnia aktualizacja: marzec 2026</p>
              <div className="space-y-5 text-slate-300 text-sm leading-relaxed">
                <section className="space-y-2">
                  <h3 className="text-indigo-400 font-semibold">1. Jakie dane zbieramy</h3>
                  <ul className="list-disc pl-5 space-y-1 text-slate-400">
                    <li><strong className="text-slate-200">Konto:</strong> nazwa użytkownika, adres e-mail, hasło (zaszyfrowane).</li>
                    <li><strong className="text-slate-200">Aktywność:</strong> wyniki rund, punkty, monety, gemy, poziom.</li>
                    <li><strong className="text-slate-200">Treści:</strong> zdjęcia panoramiczne przesłane przez użytkownika.</li>
                    <li><strong className="text-slate-200">Avatar:</strong> opcjonalne zdjęcie profilowe.</li>
                  </ul>
                </section>
                <section className="space-y-2">
                  <h3 className="text-indigo-400 font-semibold">2. Jak używamy danych</h3>
                  <ul className="list-disc pl-5 space-y-1 text-slate-400">
                    <li>Do obsługi konta i uwierzytelnienia.</li>
                    <li>Do wyświetlania tabeli wyników i statystyk gry.</li>
                    <li>Do moderacji przesłanych treści.</li>
                  </ul>
                </section>
                <section className="space-y-2">
                  <h3 className="text-indigo-400 font-semibold">3. Udostępnianie danych</h3>
                  <p className="text-slate-400">Dane nie są udostępniane podmiotom trzecim. Nazwa użytkownika i statystyki są widoczne publicznie w tabeli wyników.</p>
                </section>
                <section className="space-y-2">
                  <h3 className="text-indigo-400 font-semibold">4. Pliki cookie</h3>
                  <p className="text-slate-400">Używamy wyłącznie sesyjnych plików cookie niezbędnych do logowania. Brak ciasteczek śledzących.</p>
                </section>
                <section className="space-y-2">
                  <h3 className="text-indigo-400 font-semibold">5. Usunięcie danych</h3>
                  <p className="text-slate-400">Aby usunąć konto, skontaktuj się z administratorem serwisu.</p>
                </section>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style jsx global>{`
        @keyframes kenBurns {
          from { transform: scale(1.05); }
          to   { transform: scale(1); }
        }
      `}</style>
    </div>
  )
}
