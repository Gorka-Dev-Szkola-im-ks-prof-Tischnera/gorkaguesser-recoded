'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { ggIcon } from '@/lib/ggAssets'
import { GGNum } from '@/components/gg'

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

  /* The design paints this strip as a hazard sticker taped across the top of
     the page: flat accent fill, hard ink edge, no gradient, no blur. Accent
     colours are identical in both schemes, so the ink/white text on them is
     safe to state literally. */
  const barClass = isExpired
    ? 'bg-[var(--gg-pink)] text-white'
    : 'bg-[var(--gg-yellow)] text-[#141118]'
  const onAccentInk = isExpired ? 'text-white' : 'text-[#141118]'

  /** Hard-edged OTP box — the design's field recipe, sized for one digit. */
  const digitClass = (filled: string) =>
    `h-10 w-9 border-2 bg-[var(--gg-card)] text-center font-num text-lg text-[var(--gg-ink)] shadow-[2px_2px_0_rgb(0_0_0_/_0.35)] outline-none transition-colors ${
      filled ? 'border-[var(--gg-pink)]' : 'border-[var(--gg-edge)]'
    } focus:border-[var(--gg-pink)]`

  /** Loud action on the accent strip. */
  const actionClass =
    'inline-flex cursor-pointer items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-purple)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-white shadow-[2px_2px_0_rgb(0_0_0_/_0.35)] transition-transform duration-150 hover:-translate-y-0.5 disabled:opacity-60'

  /** Quiet action — dashed outline cut straight out of the strip. */
  const quietClass = `inline-flex cursor-pointer items-center gap-1.5 border-2 border-dashed border-[var(--gg-edge)] bg-transparent px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] transition-colors hover:bg-[rgb(20_17_24_/_0.12)] ${onAccentInk}`

  const dismissButton = (
    <button
      type="button"
      onClick={handleDismiss}
      className={`cursor-pointer border-0 bg-transparent px-1 font-mono text-lg font-bold leading-none opacity-70 transition-opacity hover:opacity-100 ${onAccentInk}`}
      aria-label="Pomiń"
    >
      ×
    </button>
  )

  const stepBack = (
    <button
      type="button"
      onClick={() => setStep('idle')}
      className={`cursor-pointer border-0 bg-transparent px-1 font-mono text-lg font-bold leading-none opacity-70 transition-opacity hover:opacity-100 ${onAccentInk}`}
      aria-label="Anuluj"
    >
      ×
    </button>
  )

  return (
    <div className={`w-full border-b-[3px] border-[var(--gg-edge)] ${barClass}`}>
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-2.5">

        {/* IDLE — main banner */}
        {(step === 'idle' || step === 'sending') && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ggIcon('ui', 'bubble-alert')}
              alt=""
              aria-hidden
              draggable={false}
              className="w-8 flex-none"
            />
            <div className="min-w-0 flex-1">
              <p className={`m-0 font-ui text-sm font-bold leading-tight ${onAccentInk}`}>
                {isExpired
                  ? 'Okres próbny wygasł — zweryfikuj e-mail, aby grać'
                  : 'Zweryfikuj swój e-mail, aby zachować konto i rankingi'}
              </p>
              <p className={`m-0 mt-0.5 truncate font-mono text-[10px] font-bold uppercase tracking-[1px] opacity-70 ${onAccentInk}`}>
                Wysłany na: {email}
              </p>
            </div>

            <span className="flex flex-none flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[#141118] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] ${
                  isExpired ? 'text-[var(--gg-pink)]' : 'text-[var(--gg-yellow)]'
                }`}
              >
                {isExpired ? (
                  'Czas minął'
                ) : (
                  <>
                    <GGNum className="text-[14px]">{daysLeft}</GGNum>
                    {daysLeft === 1 ? 'dzień' : 'dni'}
                  </>
                )}
              </span>
              <button onClick={handleSendCode} disabled={step === 'sending'} className={actionClass}>
                {step === 'sending' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Wyślij kod
              </button>
              <button type="button" onClick={() => setStep('changing_email')} className={quietClass}>
                Zmień e-mail
              </button>
              {!isExpired && dismissButton}
            </span>
          </>
        )}

        {/* CODE ENTRY — inline OTP */}
        {(step === 'code_entry' || step === 'verifying') && (
          <form onSubmit={handleVerifyCode} className="flex w-full flex-wrap items-center gap-3">
            <span className={`flex flex-none items-center gap-2 font-ui text-sm font-bold ${onAccentInk}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('ui', 'bubble-alert')} alt="" aria-hidden draggable={false} className="w-7" />
              Wpisz kod z e-maila
            </span>
            <div className="flex gap-1.5" onPaste={handlePaste(setDigits, inputRefs)}>
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => { inputRefs.current[i] = el }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={d}
                  aria-label={`Cyfra ${i + 1}`}
                  onChange={(e) => handleDigitChange(inputRefs, setDigits)(i, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(inputRefs, digits)(i, e)}
                  className={digitClass(d)}
                />
              ))}
            </div>
            <button
              type="submit"
              disabled={step === 'verifying' || digits.join('').length < CODE_LENGTH}
              className={`${actionClass} disabled:opacity-50`}
            >
              {step === 'verifying' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Zweryfikuj
            </button>
            <button
              type="button"
              onClick={handleResend}
              disabled={step === 'verifying' || resending || resendCooldown > 0}
              className={`inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent font-mono text-[10px] font-bold uppercase tracking-[1px] underline decoration-dashed underline-offset-4 transition-opacity disabled:cursor-not-allowed disabled:opacity-50 ${onAccentInk}`}
            >
              {resending
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={ggIcon('ui', 'refresh')} alt="" aria-hidden draggable={false} className="w-3.5" />
                )}
              {resendCooldown > 0 ? `Wyślij ponownie (${resendCooldown}s)` : 'Wyślij ponownie'}
            </button>
            {stepBack}
          </form>
        )}

        {/* CHANGE EMAIL — input new address */}
        {step === 'changing_email' && (
          <form onSubmit={handleSendEmailChange} className="flex w-full flex-wrap items-center gap-3">
            <span className={`flex flex-none items-center gap-2 font-ui text-sm font-bold ${onAccentInk}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('ui', 'bubble-dots')} alt="" aria-hidden draggable={false} className="w-7" />
              Nowy adres e-mail
            </span>
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="nowy@email.com"
              aria-label="Nowy adres e-mail"
              className="gg-field min-w-0 flex-1 px-3 py-2 font-ui text-sm"
              autoFocus
            />
            <button type="submit" disabled={!newEmail.trim()} className={`${actionClass} disabled:opacity-50`}>
              Wyślij kod
            </button>
            {stepBack}
          </form>
        )}

        {/* CONFIRM EMAIL CHANGE — OTP for new address */}
        {step === 'confirming_email' && (
          <form onSubmit={handleConfirmEmailChange} className="flex w-full flex-wrap items-center gap-3">
            <span className={`flex flex-none items-center gap-2 font-ui text-sm font-bold ${onAccentInk}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('ui', 'bubble-alert')} alt="" aria-hidden draggable={false} className="w-7" />
              Kod wysłany na {newEmail}
            </span>
            <div className="flex gap-1.5" onPaste={handlePaste(setChangeDigits, changeInputRefs)}>
              {changeDigits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => { changeInputRefs.current[i] = el }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={d}
                  aria-label={`Cyfra ${i + 1}`}
                  onChange={(e) => handleDigitChange(changeInputRefs, setChangeDigits)(i, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(changeInputRefs, changeDigits)(i, e)}
                  className={digitClass(d)}
                />
              ))}
            </div>
            <button
              type="submit"
              disabled={changeDigits.join('').length < CODE_LENGTH}
              className={`${actionClass} disabled:opacity-50`}
            >
              Potwierdź zmianę
            </button>
            {stepBack}
          </form>
        )}
      </div>
    </div>
  )
}
