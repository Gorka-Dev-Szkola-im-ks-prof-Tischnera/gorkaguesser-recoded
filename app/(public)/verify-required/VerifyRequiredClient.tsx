'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { ggIcon } from '@/lib/ggAssets'

/* eslint-disable @next/next/no-img-element -- design art, fixed size, /public. */

const CODE_LENGTH = 6

/** Die-cut code box: dashed while empty, hard pink edge once a digit lands. */
const digitClass = (filled: boolean) =>
  `h-[52px] w-11 border-[3px] bg-[var(--gg-paper)] text-center font-num text-[20px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)] outline-none transition-[border-color,box-shadow] duration-150 focus:border-solid focus:border-[var(--gg-pink)] focus:shadow-[2px_2px_0_var(--gg-shadow),0_0_0_3px_rgb(255_61_154_/_0.25)] ${
    filled ? 'border-solid border-[var(--gg-pink)]' : 'border-dashed border-[var(--gg-sketch)]'
  }`

const PRIMARY =
  'gg-submit px-4 py-3 font-display text-[14px] disabled:opacity-50'
const SECONDARY =
  'w-full cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-4 py-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)] disabled:cursor-not-allowed disabled:opacity-50'
const BACK_LINK =
  'cursor-pointer border-0 bg-transparent font-mono text-[11px] font-bold uppercase tracking-[1.5px] text-[var(--gg-meta)] transition-colors hover:text-[var(--gg-pink)]'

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
        <button onClick={handleSendCode} disabled={step === 'sending'} className={PRIMARY}>
          {step === 'sending' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <img
              src={ggIcon('ui', 'bubble-dots')}
              alt=""
              aria-hidden
              draggable={false}
              width={18}
              height={18}
              className="w-[18px] select-none"
            />
          )}
          Wyślij kod weryfikacyjny
        </button>
        <button onClick={() => setStep('changing_email')} disabled={step === 'sending'} className={SECONDARY}>
          Zmień adres e-mail
        </button>
      </div>
    )
  }

  if (step === 'code_entry' || (step === 'verifying' && digits.join('') !== '')) {
    return (
      <form onSubmit={handleVerifyCode} className="flex flex-col items-center gap-4">
        <p className="m-0 font-ui text-[13px] text-[var(--gg-muted)]">
          Wpisz kod wysłany na <span className="font-bold text-[var(--gg-ink)]">{email}</span>
        </p>
        <div
          className="flex gap-2"
          onPaste={(e) => handlePaste(setDigits, inputRefs)(e)}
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
              className={digitClass(Boolean(d))}
            />
          ))}
        </div>
        <div className="flex flex-col w-full gap-2">
          <button
            type="submit"
            disabled={step === 'verifying' || digits.join('').length < CODE_LENGTH}
            className={PRIMARY}
          >
            {step === 'verifying' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <img
                src={ggIcon('fun', 'checkmark')}
                alt=""
                aria-hidden
                draggable={false}
                width={18}
                height={18}
                className="w-[18px] select-none"
              />
            )}
            Zweryfikuj konto
          </button>
          <button type="button" onClick={() => setStep('idle')} className={BACK_LINK}>
            Wróć
          </button>
        </div>
      </form>
    )
  }

  if (step === 'changing_email') {
    return (
      <form onSubmit={handleSendEmailChange} className="flex flex-col gap-3">
        <p className="m-0 text-center font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">
          Podaj nowy adres e-mail
        </p>
        <input
          type="email"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          placeholder="nowy@email.com"
          className="gg-field px-3.5 py-3 font-mono text-[13px]"
          autoFocus
        />
        <button type="submit" disabled={!newEmail.trim()} className={PRIMARY}>
          Wyślij kod potwierdzający
        </button>
        <button type="button" onClick={() => setStep('idle')} className={BACK_LINK}>
          Wróć
        </button>
      </form>
    )
  }

  if (step === 'confirming_email') {
    return (
      <form onSubmit={handleConfirmEmailChange} className="flex flex-col items-center gap-4">
        <p className="m-0 font-ui text-[13px] text-[var(--gg-muted)]">
          Wpisz kod wysłany na <span className="font-bold text-[var(--gg-ink)]">{newEmail}</span>
        </p>
        <div
          className="flex gap-2"
          onPaste={(e) => handlePaste(setChangeDigits, changeInputRefs)(e)}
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
              className={digitClass(Boolean(d))}
            />
          ))}
        </div>
        <div className="flex flex-col w-full gap-2">
          <button
            type="submit"
            disabled={changeDigits.join('').length < CODE_LENGTH}
            className={PRIMARY}
          >
            Potwierdź zmianę e-maila
          </button>
          <button type="button" onClick={() => setStep('changing_email')} className={BACK_LINK}>
            Wróć
          </button>
        </div>
      </form>
    )
  }

  return null
}
