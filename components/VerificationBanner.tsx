'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { toast } from 'sonner'
import { X, Mail, Loader2, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react'

const CODE_LENGTH = 6

type Step = 'idle' | 'sending' | 'code_entry' | 'verifying' | 'changing_email' | 'email_sent' | 'confirming_email'

export default function VerificationBanner({ daysLeft, email }: { daysLeft: number; email: string }) {
  const [dismissed, setDismissed] = useState(false)
  const [step, setStep] = useState<Step>('idle')
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''))
  const [newEmail, setNewEmail] = useState('')
  const [changeDigits, setChangeDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''))
  const [resending, setResending] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])
  const changeInputRefs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (typeof window !== 'undefined' && sessionStorage.getItem('verifyBannerDismissed') === '1') {
      setDismissed(true)
    }
  }, [])

  useEffect(() => {
    if (step === 'code_entry') inputRefs.current[0]?.focus()
  }, [step])

  useEffect(() => {
    if (step === 'confirming_email') changeInputRefs.current[0]?.focus()
  }, [step])

  const handleDismiss = useCallback(() => {
    sessionStorage.setItem('verifyBannerDismissed', '1')
    setDismissed(true)
  }, [])

  useEffect(() => {
    if (resendCooldown <= 0) return
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [resendCooldown])

  const handleSendCode = useCallback(async () => {
    setStep('sending')
    try {
      const res = await fetch('/api/auth/send-verify', { method: 'POST' })
      const j = await res.json()
      if (res.ok) {
        setDigits(Array(CODE_LENGTH).fill(''))
        setResendCooldown(58)
        setStep('code_entry')
      } else {
        toast.error(j.error ?? 'Nie udało się wysłać kodu')
        setStep('idle')
      }
    } catch {
      toast.error('Błąd sieci')
      setStep('idle')
    }
  }, [])

  const handleResend = useCallback(async () => {
    if (resendCooldown > 0 || resending) return
    setResending(true)
    try {
      const res = await fetch('/api/auth/send-verify', { method: 'POST' })
      const j = await res.json()
      if (res.ok) {
        toast.success('Wysłano nowy kod')
        setDigits(Array(CODE_LENGTH).fill(''))
        setResendCooldown(58)
        inputRefs.current[0]?.focus()
      } else {
        toast.error(j.error ?? 'Nie udało się wysłać kodu')
        if (res.status === 429) setResendCooldown(58)
      }
    } catch {
      toast.error('Błąd sieci')
    } finally {
      setResending(false)
    }
  }, [resendCooldown, resending])

  const handleDigitChange = useCallback((refs: React.MutableRefObject<(HTMLInputElement | null)[]>, setter: React.Dispatch<React.SetStateAction<string[]>>) => (index: number, value: string) => {
    const char = value.replace(/\D/g, '').slice(-1)
    setter((prev) => {
      const next = [...prev]
      next[index] = char
      return next
    })
    if (char && index < CODE_LENGTH - 1) refs.current[index + 1]?.focus()
  }, [])

  const handleDigitKeyDown = useCallback((refs: React.MutableRefObject<(HTMLInputElement | null)[]>, digits: string[]) => (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) refs.current[index - 1]?.focus()
    if (e.key === 'ArrowLeft' && index > 0) refs.current[index - 1]?.focus()
    if (e.key === 'ArrowRight' && index < CODE_LENGTH - 1) refs.current[index + 1]?.focus()
  }, [])

  const handlePaste = useCallback((setter: React.Dispatch<React.SetStateAction<string[]>>, refs: React.MutableRefObject<(HTMLInputElement | null)[]>) => (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH)
    if (!text) return
    e.preventDefault()
    setter((prev) => {
      const next = [...prev]
      text.split('').forEach((c, i) => { next[i] = c })
      return next
    })
    refs.current[Math.min(text.length, CODE_LENGTH - 1)]?.focus()
  }, [])

  const handleVerifyCode = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    const code = digits.join('')
    if (code.length < CODE_LENGTH) { toast.error('Wpisz pełny 6-cyfrowy kod'); return }
    setStep('verifying')
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success('E-mail zweryfikowany!')
        window.location.reload()
      } else {
        toast.error(j.error ?? 'Nieprawidłowy kod')
        setDigits(Array(CODE_LENGTH).fill(''))
        setStep('code_entry')
        inputRefs.current[0]?.focus()
      }
    } catch {
      toast.error('Błąd sieci')
      setStep('code_entry')
    }
  }, [digits, email])

  const handleSendEmailChange = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newEmail.trim()) return
    setStep('sending')
    try {
      const res = await fetch('/api/profile/email', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newEmail.trim() }),
      })
      const j = await res.json()
      if (res.ok) {
        setChangeDigits(Array(CODE_LENGTH).fill(''))
        setStep('confirming_email')
      } else {
        toast.error(j.error ?? 'Błąd wysyłania')
        setStep('changing_email')
      }
    } catch {
      toast.error('Błąd sieci')
      setStep('changing_email')
    }
  }, [newEmail])

  const handleConfirmEmailChange = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    const code = changeDigits.join('')
    if (code.length < CODE_LENGTH) { toast.error('Wpisz pełny 6-cyfrowy kod'); return }
    setStep('verifying')
    try {
      const res = await fetch('/api/profile/email/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success('Adres e-mail zmieniony i zweryfikowany!')
        window.location.reload()
      } else {
        toast.error(j.error ?? 'Nieprawidłowy kod')
        setChangeDigits(Array(CODE_LENGTH).fill(''))
        setStep('confirming_email')
        changeInputRefs.current[0]?.focus()
      }
    } catch {
      toast.error('Błąd sieci')
      setStep('confirming_email')
    }
  }, [changeDigits])

  if (dismissed) return null

  const isExpired = daysLeft === 0
  const accentClass = isExpired
    ? 'bg-red-950/80 border-red-800/60'
    : 'bg-violet-950/80 border-violet-800/40'
  const barClass = isExpired ? 'bg-red-600' : 'bg-violet-600'
  const badgeClass = isExpired
    ? 'bg-red-900/60 border border-red-700/60 text-red-300'
    : 'bg-violet-900/60 border border-violet-700/60 text-violet-300'

  return (
    <div className={`w-full border-b ${accentClass} backdrop-blur-sm`}>
      {/* Accent line */}
      <div className={`h-0.5 w-full ${barClass}`} />

      <div className="max-w-5xl mx-auto px-4 py-3">
        {/* IDLE — main banner */}
        {(step === 'idle' || step === 'sending') && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              {isExpired
                ? <AlertTriangle className="h-5 w-5 text-red-400 shrink-0" />
                : <Mail className="h-5 w-5 text-violet-400 shrink-0" />}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-100 leading-tight">
                  {isExpired
                    ? 'Okres próbny wygasł — zweryfikuj e-mail, aby grać'
                    : 'Zweryfikuj swój e-mail, aby zachować konto i rankingi'}
                </p>
                <p className="text-xs text-slate-400 mt-0.5 truncate">Wysłany na: {email}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${badgeClass}`}>
                {isExpired ? 'Czas minął' : `${daysLeft} ${daysLeft === 1 ? 'dzień pozostał' : 'dni pozostało'}`}
              </span>
              <button
                onClick={handleSendCode}
                disabled={step === 'sending'}
                className="flex items-center gap-1.5 text-xs font-semibold bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white px-3 py-1.5 rounded-lg transition-colors"
              >
                {step === 'sending' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
                Wyślij kod
              </button>
              <button
                onClick={() => setStep('changing_email')}
                className="text-xs font-medium text-slate-300 hover:text-slate-100 px-3 py-1.5 rounded-lg border-2 border-[var(--gg-edge)] hover:border-slate-500 transition-colors"
              >
                Zmień e-mail
              </button>
              {!isExpired && (
                <button
                  onClick={handleDismiss}
                  className="p-1.5 text-slate-500 hover:text-slate-300 transition-colors rounded-lg hover:bg-slate-800"
                  aria-label="Pomiń"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* CODE ENTRY — inline OTP */}
        {(step === 'code_entry' || step === 'verifying') && (
          <form onSubmit={handleVerifyCode}>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-2 shrink-0">
                <CheckCircle2 className="h-5 w-5 text-violet-400" />
                <span className="text-sm font-medium text-slate-200">Wpisz kod z e-maila</span>
              </div>
              <div
                className="flex gap-1.5"
                onPaste={handlePaste(setDigits, inputRefs)}
              >
                {digits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => { inputRefs.current[i] = el }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={d}
                    onChange={(e) => handleDigitChange(inputRefs, setDigits)(i, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(inputRefs, digits)(i, e)}
                    className={`w-9 h-10 text-center text-base font-bold rounded-lg border bg-slate-800 text-slate-100 outline-none transition-all
                      ${d ? 'border-violet-500 ring-1 ring-violet-500/30' : 'border-slate-600'}
                      focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  disabled={step === 'verifying' || digits.join('').length < CODE_LENGTH}
                  className="flex items-center gap-1.5 text-xs font-semibold bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg transition-colors"
                >
                  {step === 'verifying' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Zweryfikuj
                </button>
                <button
                  type="button"
                  onClick={() => setStep('idle')}
                  className="p-1.5 text-slate-500 hover:text-slate-300 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleResend}
                disabled={step === 'verifying' || resending || resendCooldown > 0}
                className="flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {resending
                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  : <RefreshCw className="h-3.5 w-3.5" />}
                {resendCooldown > 0 ? `Wyślij ponownie (${resendCooldown}s)` : 'Wyślij ponownie'}
              </button>
            </div>
          </form>
        )}

        {/* CHANGE EMAIL — input new address */}
        {step === 'changing_email' && (
          <form onSubmit={handleSendEmailChange}>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-2 shrink-0">
                <Mail className="h-5 w-5 text-violet-400" />
                <span className="text-sm font-medium text-slate-200">Nowy adres e-mail</span>
              </div>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="nowy@email.com"
                className="flex-1 min-w-0 bg-slate-800 border border-slate-600 focus:border-violet-500 text-slate-100 text-sm px-3 py-1.5 rounded-lg outline-none focus:ring-1 focus:ring-violet-500/30 placeholder:text-slate-500"
                autoFocus
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  disabled={!newEmail.trim()}
                  className="text-xs font-semibold bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg transition-colors"
                >
                  Wyślij kod
                </button>
                <button
                  type="button"
                  onClick={() => setStep('idle')}
                  className="p-1.5 text-slate-500 hover:text-slate-300 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </form>
        )}

        {/* CONFIRM EMAIL CHANGE — OTP for new address */}
        {(step === 'confirming_email') && (
          <form onSubmit={handleConfirmEmailChange}>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-2 shrink-0">
                <CheckCircle2 className="h-5 w-5 text-violet-400" />
                <span className="text-sm font-medium text-slate-200">Kod wysłany na {newEmail}</span>
              </div>
              <div
                className="flex gap-1.5"
                onPaste={handlePaste(setChangeDigits, changeInputRefs)}
              >
                {changeDigits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => { changeInputRefs.current[i] = el }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={d}
                    onChange={(e) => handleDigitChange(changeInputRefs, setChangeDigits)(i, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(changeInputRefs, changeDigits)(i, e)}
                    className={`w-9 h-10 text-center text-base font-bold rounded-lg border bg-slate-800 text-slate-100 outline-none transition-all
                      ${d ? 'border-violet-500 ring-1 ring-violet-500/30' : 'border-slate-600'}
                      focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  disabled={changeDigits.join('').length < CODE_LENGTH}
                  className="flex items-center gap-1.5 text-xs font-semibold bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg transition-colors"
                >
                  Potwierdź zmianę
                </button>
                <button
                  type="button"
                  onClick={() => setStep('idle')}
                  className="p-1.5 text-slate-500 hover:text-slate-300 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
