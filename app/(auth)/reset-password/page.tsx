'use client'

import { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGIcon, GGSkeleton, GGStrengthMeter, GGSticker } from '@/components/gg'
import { cn } from '@/lib/utils'
import {
  AuthCard,
  AuthField,
  AuthHeading,
  AuthLabel,
  AuthLinkButton,
  AuthRevealButton,
  AuthSubmit,
  AuthText,
} from '../_components/AuthKit'

function getPasswordStrength(password: string): number {
  let score = 0
  if (password.length >= 8) score++
  if (/\d/.test(password)) score++
  if (/[^a-zA-Z0-9]/.test(password)) score++
  if (password.length >= 12) score++
  return score
}

/** One line of the dashed requirements block: ticked or crossed, live. */
function Requirement({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'flex items-center gap-2 font-ui text-[14px]',
        ok ? 'text-[var(--gg-ink)]' : 'text-[var(--gg-meta)]',
      )}
    >
      <GGIcon group="fun" name={ok ? 'checkmark' : 'cross'} size={16} />
      <span className="sr-only">{ok ? 'Spełnione: ' : 'Jeszcze nie: '}</span>
      {children}
    </span>
  )
}

function ResetPasswordForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token') ?? ''

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  if (!token) {
    return (
      <AuthCard label="Link wygasł" tone="pink" blob="blobBroken" tilt="rotate-[0.5deg]">
        <AuthHeading tone="pink">Nieprawidłowy link</AuthHeading>
        <AuthText>
          Link do resetowania hasła jest nieważny albo minęło już 30 minut. Wyślij sobie nowy.
        </AuthText>
        <AuthLinkButton href="/forgot-password">Wyślij nowy link</AuthLinkButton>
        <AuthLinkButton href="/login">← Wróć do logowania</AuthLinkButton>
      </AuthCard>
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirm) {
      toast.error('Hasła się nie zgadzają')
      return
    }
    if (password.length < 6) {
      toast.error('Hasło musi mieć co najmniej 6 znaków')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? 'Błąd serwera')
      } else {
        setDone(true)
        setTimeout(() => router.push('/login?haslo=1'), 2500)
      }
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <AuthCard label="Gotowe" tone="lime" tilt="rotate-[0.5deg]">
        <GGSticker art="blobCelebrate" rotate={-6} float={3.6} className="w-24 self-center" />
        <AuthHeading tone="lime" className="text-center">
          Hasło zmienione!
        </AuthHeading>
        <AuthText className="text-center">
          Za chwilę przeniesiemy Cię do logowania. Wejdź nazwą i nowym hasłem.
        </AuthText>
        <AuthLinkButton href="/login?haslo=1">Zaloguj się teraz</AuthLinkButton>
      </AuthCard>
    )
  }

  const strength = getPasswordStrength(password)
  const longEnough = password.length >= 6
  const matches = confirm.length > 0 && password === confirm

  return (
    <AuthCard label="Link działa" tone="cyan" blob="blobCool" tilt="rotate-[0.5deg]">
      <AuthHeading tone="cyan">Ustaw nowe hasło</AuthHeading>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <AuthField
            id="password"
            label="Nowe hasło"
            type={showPass ? 'text' : 'password'}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="min. 6 znaków"
            className="pr-14"
            trailing={<AuthRevealButton shown={showPass} onToggle={() => setShowPass(!showPass)} />}
          />
          {password.length > 0 && <GGStrengthMeter score={strength} />}
        </div>

        <AuthField
          id="confirm"
          label="Powtórz nowe hasło"
          type={showPass ? 'text' : 'password'}
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          placeholder="jeszcze raz"
        />

        <div
          className="flex flex-col gap-1.5 border-[2px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3 py-3"
          aria-live="polite"
        >
          <AuthLabel>Wymagania</AuthLabel>
          <Requirement ok={longEnough}>min. 6 znaków</Requirement>
          <Requirement ok={matches}>oba pola z tym samym hasłem</Requirement>
        </div>

        <AuthSubmit type="submit" tone="cyan" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Zapisywanie…
            </>
          ) : (
            'Zapisz nowe hasło'
          )}
        </AuthSubmit>
      </form>

      <AuthLinkButton href="/login?haslo=1">← Wróć do logowania</AuthLinkButton>
    </AuthCard>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <AuthCard label="Chwileczkę" tone="cyan" tilt="rotate-[0.5deg]">
          <GGSkeleton height={26} width="60%" />
          <GGSkeleton height={48} />
          <GGSkeleton height={48} />
        </AuthCard>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  )
}
