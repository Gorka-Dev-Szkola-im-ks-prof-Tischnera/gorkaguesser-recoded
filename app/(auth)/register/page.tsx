'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { toast } from 'sonner'
import { Eye, EyeOff, Loader2, MapPin, Swords, Trophy, CheckCircle2, XCircle, User, Lock, AtSign, Sparkles } from 'lucide-react'
import { motion } from 'framer-motion'
import { Turnstile } from '@marsidev/react-turnstile'

const FEATURES = [
  { icon: MapPin, label: '5 rund' },
  { icon: Swords, label: 'Tryb Versus' },
  { icon: Trophy, label: 'Ranking' },
]

function getPasswordStrength(password: string): number {
  let score = 0
  if (password.length >= 8) score++
  if (/\d/.test(password)) score++
  if (/[^a-zA-Z0-9]/.test(password)) score++
  if (password.length >= 12) score++
  return score
}

const STRENGTH_LABELS = ['', 'Słabe', 'Średnie', 'Dobre', 'Silne']
const STRENGTH_COLORS = ['', 'bg-rose-500', 'bg-orange-400', 'bg-yellow-400', 'bg-emerald-500']

export default function RegisterPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmValue, setConfirmValue] = useState('')
  const [confirmTouched, setConfirmTouched] = useState(false)
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)

  const strength = getPasswordStrength(password)
  const confirmMatch = confirmTouched && confirmValue.length > 0
    ? confirmValue === password
    : null

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    if (data.get('password') !== data.get('confirmPassword')) {
      toast.error('Hasła nie są identyczne')
      return
    }
    if (!captchaToken) {
      toast.error('Potwierdź, że nie jesteś robotem')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: data.get('username'),
          displayName: data.get('displayName'),
          email: data.get('email'),
          password: data.get('password'),
          captchaToken,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error ?? 'Błąd rejestracji')
        setCaptchaToken(null)
      } else {
        const email = data.get('email') as string
        router.push(`/verify-email?email=${encodeURIComponent(email)}`)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-slate-950">

      {/* ── LEFT PORTAL PANEL (desktop only) ── */}
      <div className="hidden lg:flex lg:relative lg:w-[55%] overflow-hidden">
        <div className="absolute inset-0 scale-[1.05] animate-[kenBurns_8s_ease-out_forwards]">
          <Image
            src="/logo/Logo_banner_logging.png"
            alt="Korytarz szkolny"
            fill
            className="object-cover"
            priority
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950/90 via-slate-950/60 to-slate-950/80" />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-80 h-80 bg-indigo-600/10 rounded-full blur-3xl" />
        </div>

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
            Dołącz do zabawy!
          </p>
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
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 lg:px-16 bg-slate-950 relative overflow-y-auto">
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-transparent hidden lg:block" />

        <div className="absolute inset-0 lg:hidden opacity-[0.06] pointer-events-none">
          <Image src="/logo/Logo_banner_logging.png" alt="" fill className="object-cover" />
        </div>

        {/* Dot grid texture */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.035] pointer-events-none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="reg-dots" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="1.5" cy="1.5" r="1.5" fill="white" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#reg-dots)" />
        </svg>

        {/* Corner glow */}
        <div className="absolute bottom-0 right-0 w-64 h-64 bg-violet-600/5 rounded-full blur-3xl pointer-events-none" />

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

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
          >
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-3xl font-bold text-slate-50">Rejestracja</h1>
              <Sparkles className="h-5 w-5 text-violet-400 mb-0.5 shrink-0" />
            </div>
            <p className="text-slate-400 text-sm mb-8">Stwórz konto i zagraj</p>
          </motion.div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Tag (username) */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.18 }}
              className="space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <label htmlFor="username" className="text-sm font-medium text-slate-300">
                    Tag (login)
                  </label>
                  <p className="text-xs text-slate-500 mt-0.5">Używany do logowania. Nie można zmienić.</p>
                </div>
                <span className={`text-xs tabular-nums ${username.length > 18 ? 'text-rose-400' : 'text-slate-500'}`}>
                  {username.length}/20
                </span>
              </div>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none" />
                <input
                  id="username"
                  name="username"
                  required
                  minLength={3}
                  maxLength={20}
                  pattern="[a-zA-Z0-9_]+"
                  title="Tylko litery, cyfry i _"
                  autoFocus
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full h-11 rounded-lg bg-slate-900 border border-slate-700/60 pl-10 pr-4 text-sm text-slate-50 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all duration-200"
                />
              </div>
            </motion.div>

            {/* Display Name */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.21 }}
              className="space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <label htmlFor="displayName" className="text-sm font-medium text-slate-300">
                    Nazwa wyświetlana
                  </label>
                  <p className="text-xs text-slate-500 mt-0.5">Widoczna publicznie. Możesz ją zmienić.</p>
                </div>
                <span className={`text-xs tabular-nums ${displayName.length > 28 ? 'text-rose-400' : 'text-slate-500'}`}>
                  {displayName.length}/32
                </span>
              </div>
              <div className="relative">
                <Sparkles className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none" />
                <input
                  id="displayName"
                  name="displayName"
                  required
                  minLength={1}
                  maxLength={32}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full h-11 rounded-lg bg-slate-900 border border-slate-700/60 pl-10 pr-4 text-sm text-slate-50 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all duration-200"
                />
              </div>
            </motion.div>

            {/* Email */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.24 }}
              className="space-y-1.5"
            >
              <label htmlFor="email" className="text-sm font-medium text-slate-300">
                Email
              </label>
              <div className="relative">
                <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  className="w-full h-11 rounded-lg bg-slate-900 border border-slate-700/60 pl-10 pr-4 text-sm text-slate-50 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all duration-200"
                />
              </div>
            </motion.div>

            {/* Password */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.30 }}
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
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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

              {/* Strength bar */}
              {password.length > 0 && (
                <div className="space-y-1">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4].map((level) => (
                      <div
                        key={level}
                        className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                          strength >= level ? STRENGTH_COLORS[strength] : 'bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <p className={`text-xs ${STRENGTH_COLORS[strength].replace('bg-', 'text-').replace('500', '400').replace('400', '400')}`}>
                    {STRENGTH_LABELS[strength]}
                  </p>
                </div>
              )}
            </motion.div>

            {/* Confirm Password */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.36 }}
              className="space-y-1.5"
            >
              <label htmlFor="confirmPassword" className="text-sm font-medium text-slate-300">
                Potwierdź hasło
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none" />
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  required
                  value={confirmValue}
                  onChange={(e) => setConfirmValue(e.target.value)}
                  onBlur={() => setConfirmTouched(true)}
                  className={`w-full h-11 rounded-lg bg-slate-900 border pl-10 pr-20 text-sm text-slate-50 placeholder:text-slate-500 focus:outline-none focus:ring-2 transition-all duration-200 ${
                    confirmMatch === false
                      ? 'border-rose-500/60 focus:border-rose-500 focus:ring-rose-500/20'
                      : confirmMatch === true
                      ? 'border-emerald-500/60 focus:border-emerald-500 focus:ring-emerald-500/20'
                      : 'border-slate-700/60 focus:border-indigo-500 focus:ring-indigo-500/20'
                  }`}
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                  {confirmMatch !== null && (
                    confirmMatch
                      ? <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      : <XCircle className="h-4 w-4 text-rose-400" />
                  )}
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="text-slate-500 hover:text-slate-300 transition-colors"
                    tabIndex={-1}
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </motion.div>

            {/* ToS */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.40 }}
              className="flex items-start gap-2.5"
            >
              <input
                type="checkbox"
                id="terms"
                required
                className="mt-0.5 w-4 h-4 rounded border-slate-600 bg-slate-900 accent-indigo-500 shrink-0 cursor-pointer"
              />
              <label htmlFor="terms" className="text-xs text-slate-400 leading-relaxed cursor-pointer select-none">
                Akceptuję{' '}
                <Link href="/terms" target="_blank" className="text-indigo-400 hover:underline">Warunki korzystania</Link>
                {' '}i{' '}
                <Link href="/privacy" target="_blank" className="text-indigo-400 hover:underline">Politykę prywatności</Link>
              </label>
            </motion.div>

            {/* Cloudflare Turnstile — free, no usage caps */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.41 }}
              className="flex justify-center"
            >
              <Turnstile
                siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
                onSuccess={(token) => setCaptchaToken(token)}
                onExpire={() => setCaptchaToken(null)}
                onError={() => setCaptchaToken(null)}
                options={{ theme: 'dark' }}
              />
            </motion.div>

            {/* Submit */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.42 }}
              className="pt-1"
            >
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-lg shadow-indigo-500/20 hover:shadow-indigo-500/30 transition-all duration-200 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Tworzenie konta…</>
                ) : (
                  <><Sparkles className="h-4 w-4" /> Utwórz konto</>
                )}
              </button>
            </motion.div>
          </form>

          <motion.p
            className="mt-6 text-center text-sm text-slate-500"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.5 }}
          >
            Masz już konto?{' '}
            <Link href="/login" className="text-indigo-400 hover:text-indigo-300 font-medium transition-colors">
              Zaloguj się
            </Link>
          </motion.p>
        </motion.div>
      </div>

      <style jsx global>{`
        @keyframes kenBurns {
          from { transform: scale(1.05); }
          to   { transform: scale(1); }
        }
      `}</style>
    </div>
  )
}
