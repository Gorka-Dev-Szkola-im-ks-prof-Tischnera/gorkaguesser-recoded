'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { toast } from 'sonner'
import { Mail, Loader2, X, CheckCircle2 } from 'lucide-react'

const CODE_LENGTH = 6

type Step = 'idle' | 'sending' | 'code_entry' | 'verifying' | 'changing_email' | 'confirming_email'

export default function VerifyRequiredClient({ email }: { email: string }) {
  const [step, setStep] = useState<Step>('idle')
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''))
  const [newEmail, setNewEmail] = useState('')
  const [changeDigits, setChangeDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''))
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])
  const changeInputRefs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (step === 'code_entry') inputRefs.current[0]?.focus()
  }, [step])

  useEffect(() => {
    if (step === 'confirming_email') changeInputRefs.current[0]?.focus()
  }, [step])

  const handleDigitChange = (refs: React.MutableRefObject<(HTMLInputElement | null)[]>, setter: React.Dispatch<React.SetStateAction<string[]>>) => (index: number, value: string) => {
    const char = value.replace(/\D/g, '').slice(-1)
    setter((prev) => { const next = [...prev]; next[index] = char; return next })
    if (char && index < CODE_LENGTH - 1) refs.current[index + 1]?.focus()
  }

  const handleDigitKeyDown = (refs: React.MutableRefObject<(HTMLInputElement | null)[]>, digits: string[]) => (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) refs.current[index - 1]?.focus()
    if (e.key === 'ArrowLeft' && index > 0) refs.current[index - 1]?.focus()
    if (e.key === 'ArrowRight' && index < CODE_LENGTH - 1) refs.current[index + 1]?.focus()
  }

  const handlePaste = (setter: React.Dispatch<React.SetStateAction<string[]>>, refs: React.MutableRefObject<(HTMLInputElement | null)[]>) => (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH)
    if (!text) return
    e.preventDefault()
    setter((prev) => { const next = [...prev]; text.split('').forEach((c, i) => { next[i] = c }); return next })
    refs.current[Math.min(text.length, CODE_LENGTH - 1)]?.focus()
  }

  const handleSendCode = useCallback(async () => {
    setStep('sending')
    try {
      const res = await fetch('/api/auth/send-verify', { method: 'POST' })
      const j = await res.json()
      if (res.ok) {
        setDigits(Array(CODE_LENGTH).fill(''))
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
        toast.success('E-mail zweryfikowany! Przekierowanie…')
        setTimeout(() => { window.location.href = '/' }, 1500)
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
        toast.success('E-mail zmieniony i zweryfikowany! Przekierowanie…')
        setTimeout(() => { window.location.href = '/' }, 1500)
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

  if (step === 'idle' || step === 'sending') {
    return (
      <div className="flex flex-col gap-3">
        <button
          onClick={handleSendCode}
          disabled={step === 'sending'}
          className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white font-semibold py-3 rounded-xl text-sm transition-colors"
        >
          {step === 'sending' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
          Wyślij kod weryfikacyjny
        </button>
        <button
          onClick={() => setStep('changing_email')}
          disabled={step === 'sending'}
          className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 border-2 border-[var(--gg-edge)] text-slate-300 font-semibold py-3 rounded-xl text-sm transition-colors"
        >
          Zmień adres e-mail
        </button>
      </div>
    )
  }

  if (step === 'code_entry' || (step === 'verifying' && digits.join('') !== '')) {
    return (
      <form onSubmit={handleVerifyCode} className="flex flex-col items-center gap-4">
        <p className="text-sm text-slate-400">Wpisz kod wysłany na <span className="text-slate-300 font-medium">{email}</span></p>
        <div
          className="flex gap-2"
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
              className={`w-11 h-13 text-center text-lg font-bold rounded-xl border bg-slate-800/80 text-slate-100 outline-none transition-all
                ${d ? 'border-violet-500 ring-1 ring-violet-500/30' : 'border-slate-700'}
                focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30`}
            />
          ))}
        </div>
        <div className="flex flex-col w-full gap-2">
          <button
            type="submit"
            disabled={step === 'verifying' || digits.join('').length < CODE_LENGTH}
            className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold py-3 rounded-xl text-sm transition-colors"
          >
            {step === 'verifying' ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            Zweryfikuj konto
          </button>
          <button
            type="button"
            onClick={() => setStep('idle')}
            className="text-xs text-slate-500 hover:text-slate-400 transition-colors"
          >
            Wróć
          </button>
        </div>
      </form>
    )
  }

  if (step === 'changing_email') {
    return (
      <form onSubmit={handleSendEmailChange} className="flex flex-col gap-3">
        <p className="text-sm text-slate-400 text-center">Podaj nowy adres e-mail</p>
        <input
          type="email"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          placeholder="nowy@email.com"
          className="w-full bg-slate-800 border border-slate-600 focus:border-violet-500 text-slate-100 text-sm px-4 py-3 rounded-xl outline-none focus:ring-1 focus:ring-violet-500/30 placeholder:text-slate-500"
          autoFocus
        />
        <button
          type="submit"
          disabled={!newEmail.trim()}
          className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold py-3 rounded-xl text-sm transition-colors"
        >
          Wyślij kod potwierdzający
        </button>
        <button
          type="button"
          onClick={() => setStep('idle')}
          className="text-xs text-slate-500 hover:text-slate-400 transition-colors"
        >
          Wróć
        </button>
      </form>
    )
  }

  if (step === 'confirming_email') {
    return (
      <form onSubmit={handleConfirmEmailChange} className="flex flex-col items-center gap-4">
        <p className="text-sm text-slate-400">Wpisz kod wysłany na <span className="text-slate-300 font-medium">{newEmail}</span></p>
        <div
          className="flex gap-2"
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
              className={`w-11 h-13 text-center text-lg font-bold rounded-xl border bg-slate-800/80 text-slate-100 outline-none transition-all
                ${d ? 'border-violet-500 ring-1 ring-violet-500/30' : 'border-slate-700'}
                focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30`}
            />
          ))}
        </div>
        <div className="flex flex-col w-full gap-2">
          <button
            type="submit"
            disabled={changeDigits.join('').length < CODE_LENGTH}
            className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold py-3 rounded-xl text-sm transition-colors"
          >
            Potwierdź zmianę e-maila
          </button>
          <button
            type="button"
            onClick={() => setStep('changing_email')}
            className="text-xs text-slate-500 hover:text-slate-400 transition-colors"
          >
            Wróć
          </button>
        </div>
      </form>
    )
  }

  return null
}
