'use client'

import { useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Mail, ArrowLeft, Loader2, CheckCircle2 } from 'lucide-react'
import { motion } from 'framer-motion'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? 'Błąd serwera')
      } else {
        setSent(true)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-slate-950 items-center justify-center px-4">
      <motion.div
        className="w-full max-w-sm"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <Link href="/login" className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-300 text-sm mb-8 transition-colors">
          <ArrowLeft className="h-4 w-4" /> Powrót do logowania
        </Link>

        {sent ? (
          <div className="text-center space-y-4">
            <div className="flex justify-center">
              <div className="w-16 h-16 bg-emerald-500/15 rounded-full flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              </div>
            </div>
            <h1 className="font-display text-2xl uppercase tracking-[1px] text-slate-50">Sprawdź skrzynkę!</h1>
            <p className="text-slate-400 text-sm leading-relaxed">
              Jeśli konto z tym adresem istnieje, wysłaliśmy link do resetowania hasła. Link wygasa po 30 minutach.
            </p>
            <Link
              href="/login"
              className="inline-block mt-4 text-indigo-400 hover:text-indigo-300 text-sm font-medium transition-colors"
            >
              Powrót do logowania
            </Link>
          </div>
        ) : (
          <>
            <div className="mb-8">
              <h1 className="font-display text-3xl uppercase tracking-[1px] text-slate-50 mb-1">Resetuj hasło</h1>
              <p className="text-slate-400 text-sm">Podaj swój adres e-mail, a wyślemy ci link do resetowania hasła.</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <label htmlFor="email" className="text-sm font-medium text-slate-300">Adres e-mail</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none" />
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    autoFocus
                    className="gg-field h-11 pl-10 pr-4 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="gg-submit h-11 text-sm"
              >
                {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Wysyłanie…</> : 'Wyślij link'}
              </button>
            </form>
          </>
        )}
      </motion.div>
    </div>
  )
}
