'use client'

import { useRef, useState, useEffect, useCallback, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGSkeleton, GGSticker } from '@/components/gg'
import SessionProvider from '@/components/SessionProvider'
import { cn } from '@/lib/utils'
import {
  AuthCard,
  AuthHeading,
  AuthInlineLink,
  AuthSubmit,
  AuthText,
} from '../_components/AuthKit'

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
      <AuthCard label="Gotowe" tone="lime" tilt="-rotate-[0.4deg]" bodyClassName="items-center text-center">
        <GGSticker art="blobCelebrate" rotate={-6} float={3.6} className="w-24" />
        <AuthHeading tone="lime">E-mail zweryfikowany!</AuthHeading>
        <AuthText>Przekierowanie do logowania…</AuthText>
      </AuthCard>
    )
  }

  return (
    <AuthCard
      label="Ostatni krok"
      tone="yellow"
      tilt="-rotate-[0.4deg]"
      bodyClassName="items-center text-center"
    >
      <GGSticker art="blobThinking" rotate={-6} float={3.6} className="w-[100px]" />
      <AuthHeading tone="yellow">Sprawdź skrzynkę</AuthHeading>
      <AuthText>
        Wysłaliśmy 6-cyfrowy kod na{' '}
        <strong className="break-all font-bold text-[var(--gg-ink)]">{email || 'Twój adres e-mail'}</strong>.
        Wpisz go poniżej. Nie ma maila? Sprawdź spam.
      </AuthText>

      <form onSubmit={handleSubmit} className="flex w-full flex-col items-center gap-4">
        <div className="flex justify-center gap-1.5 sm:gap-2" onPaste={handlePaste}>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => { inputRefs.current[i] = el }}
              type="text"
              inputMode="numeric"
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              maxLength={1}
              value={d}
              aria-label={`Cyfra ${i + 1} z ${CODE_LENGTH}`}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              className={cn(
                'h-[58px] w-11 border-[3px] bg-[var(--gg-paper)] text-center align-middle sm:w-12',
                'font-num text-[28px] leading-none text-[var(--gg-ink)]',
                'shadow-[3px_3px_0_var(--gg-shadow)] caret-[var(--gg-pink)] outline-none',
                'transition-[border-color,color] duration-100',
                d
                  ? 'border-solid border-[var(--gg-edge)]'
                  : 'border-dashed border-[var(--gg-sketch)]',
                'focus:border-solid focus:border-[var(--gg-pink)] focus:text-[var(--gg-pink)]',
              )}
            />
          ))}
        </div>

        <AuthSubmit
          type="submit"
          tone="yellow"
          disabled={loading || digits.join('').length < CODE_LENGTH}
        >
          {loading && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
          Potwierdzam
        </AuthSubmit>
      </form>

      <div className="flex w-full flex-col items-center gap-1">
        <button
          type="button"
          onClick={handleResend}
          disabled={resending || resendCooldown > 0}
          className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-4 font-ui text-[15px] font-bold text-[var(--gg-ink)] shadow-[3px_4px_0_var(--gg-shadow)] transition-[border-color] duration-150 enabled:hover:border-solid enabled:hover:border-[var(--gg-pink)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {resending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {resendCooldown > 0 ? (
            <>
              Wyślij kod ponownie <span className="font-num">({resendCooldown} s)</span>
            </>
          ) : (
            'Wyślij kod ponownie'
          )}
        </button>
        <AuthInlineLink href="/login?haslo=1" className="text-[13px]">
          Wróć do logowania
        </AuthInlineLink>
      </div>
    </AuthCard>
  )
}

/**
 * The (auth) layout never mounted a `SessionProvider`: it sits outside the
 * (app) group, and login/register/reset have no session to read. This page is
 * the exception, because it falls back to the signed-in address when the
 * `?email=` param is missing, so `useSession()` needs a provider above it.
 * Without one the hook reads an empty context and throws while the page
 * renders, which is what turned every post-registration redirect into the bare
 * "this page couldn't load" screen. Mounted here rather than in the layout so
 * login and register do not pay for a session fetch they never use.
 */
export default function VerifyEmailPage() {
  return (
    <SessionProvider>
      <Suspense
        fallback={
          <AuthCard label="Chwileczkę" tone="yellow" tilt="-rotate-[0.4deg]" bodyClassName="items-center">
            <GGSkeleton height={26} width="60%" />
            <GGSkeleton height={56} />
          </AuthCard>
        }
      >
        <VerifyEmailInner />
      </Suspense>
    </SessionProvider>
  )
}
