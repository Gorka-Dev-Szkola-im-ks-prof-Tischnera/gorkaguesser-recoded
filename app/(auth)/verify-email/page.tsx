'use client'

import { useRef, useState, useEffect, useCallback, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2, Mail, RefreshCw, CheckCircle2 } from 'lucide-react'
import { motion } from 'framer-motion'

const CODE_LENGTH = 6

function VerifyEmailInner() {
  const router = useRouter()
  const params = useSearchParams()
  const { data: session } = useSession()
  const email = params.get('email') || session?.user?.email || ''

  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''))
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [verified, setVerified] = useState(false)
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    inputRefs.current[0]?.focus()
  }, [])

  useEffect(() => {
    if (resendCooldown <= 0) return
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [resendCooldown])

  const handleChange = useCallback((index: number, value: string) => {
    const char = value.replace(/\D/g, '').slice(-1)
    setDigits((prev) => {
      const next = [...prev]
      next[index] = char
      return next
    })
    if (char && index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus()
    }
  }, [])

  const handleKeyDown = useCallback((index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
    if (e.key === 'ArrowLeft' && index > 0) inputRefs.current[index - 1]?.focus()
    if (e.key === 'ArrowRight' && index < CODE_LENGTH - 1) inputRefs.current[index + 1]?.focus()
  }, [digits])

  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH)
    if (!text) return
    e.preventDefault()
    setDigits((prev) => {
      const next = [...prev]
      text.split('').forEach((c, i) => { next[i] = c })
      return next
    })
    const focusIdx = Math.min(text.length, CODE_LENGTH - 1)
    inputRefs.current[focusIdx]?.focus()
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const code = digits.join('')
    if (code.length < CODE_LENGTH) { toast.error('Wpisz pełny 6-cyfrowy kod'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      })
      const j = await res.json()
      if (res.ok) {
        setVerified(true)
        setTimeout(() => router.push('/login?verified=1'), 1800)
      } else {
        toast.error(j.error ?? 'Nieprawidłowy kod')
        setDigits(Array(CODE_LENGTH).fill(''))
        inputRefs.current[0]?.focus()
      }
    } finally {
      setLoading(false)
    }
  }

  async function handleResend() {
    if (resendCooldown > 0) return
    setResending(true)
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, resend: true }),
      })
      if (res.ok) {
        toast.success('Wysłano nowy kod na Twój adres e-mail')
        setResendCooldown(60)
        setDigits(Array(CODE_LENGTH).fill(''))
        inputRefs.current[0]?.focus()
      } else {
        const j = await res.json()
        toast.error(j.error ?? 'Błąd wysyłania')
      }
    } finally {
      setResending(false)
    }
  }

  if (verified) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="flex flex-col items-center gap-4 text-center"
        >
          <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-400" />
          </div>
          <h2 className="font-display text-xl uppercase tracking-[1px] text-slate-100">E-mail zweryfikowany!</h2>
          <p className="text-slate-400 text-sm">Przekierowanie do logowania…</p>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md"
      >
        {/* Card */}
        <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl overflow-hidden shadow-2xl">
          {/* Accent bar */}
          <div className="h-1 bg-indigo-600" />

          <div className="px-8 py-8">
            {/* Icon + heading */}
            <div className="flex flex-col items-center text-center mb-8">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-4">
                <Mail className="h-7 w-7 text-indigo-400" />
              </div>
              <h1 className="font-display text-2xl uppercase tracking-[1px] text-slate-100 mb-2">Zweryfikuj e-mail</h1>
              <p className="text-slate-400 text-sm leading-relaxed">
                Wysłaliśmy 6-cyfrowy kod na<br />
                <span className="text-slate-300 font-medium">{email || 'Twój adres e-mail'}</span>
              </p>
            </div>

            {/* OTP inputs */}
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="flex gap-2.5 justify-center" onPaste={handlePaste}>
                {digits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => { inputRefs.current[i] = el }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={d}
                    onChange={(e) => handleChange(i, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(i, e)}
                    className={`w-12 h-14 text-center text-xl font-bold rounded-xl border bg-slate-800 text-slate-100 transition-all outline-none
                      ${d ? 'border-indigo-500 ring-1 ring-indigo-500/30' : 'border-slate-700'}
                      focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30`}
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={loading || digits.join('').length < CODE_LENGTH}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl text-sm transition-all"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Zweryfikuj konto
              </button>
            </form>

            {/* Resend */}
            <div className="mt-5 flex flex-col items-center gap-2">
              <p className="text-xs text-slate-500">Nie dostałeś kodu?</p>
              <button
                onClick={handleResend}
                disabled={resending || resendCooldown > 0}
                className="flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {resending
                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  : <RefreshCw className="h-3.5 w-3.5" />}
                {resendCooldown > 0 ? `Wyślij ponownie (${resendCooldown}s)` : 'Wyślij ponownie'}
              </button>
            </div>

            {/* Back to login */}
            <div className="mt-6 pt-5 border-t border-slate-800 text-center">
              <Link href="/login" className="text-xs text-slate-500 hover:text-slate-400 transition-colors">
                Wróć do logowania
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
      </div>
    }>
      <VerifyEmailInner />
    </Suspense>
  )
}
