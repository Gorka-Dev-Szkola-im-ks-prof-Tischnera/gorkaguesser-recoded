'use client'

import { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGButton, GGField, GGIcon, GGSkeleton, GGStrengthMeter, GGSticker } from '@/components/gg'
import { cn } from '@/lib/utils'
import { AuthCard, AuthHeading, AuthSubmit, AuthText } from '../_components/AuthKit'

function getPasswordStrength(password: string): number {
  let score = 0
  if (password.length >= 8) score++
  if (/\d/.test(password)) score++
  if (/[^a-zA-Z0-9]/.test(password)) score++
  if (password.length >= 12) score++
  return score
}

/** One line of the dashed requirements block — ticked or crossed, live. */
function Requirement({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'flex items-center gap-2 font-ui text-[12px]',
        ok ? 'text-[var(--gg-ink)]' : 'text-[var(--gg-meta)]',
      )}
    >
      <GGIcon group="fun" name={ok ? 'checkmark' : 'cross'} size={14} />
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
        <AuthText>Link do resetowania hasła jest nieważny lub wygasł.</AuthText>
        <GGButton
          as={Link}
          href="/forgot-password"
          variant="ghost"
          size="sm"
          className="self-center font-mono text-[11px] tracking-[1px]"
        >
          Wyślij nowy link
        </GGButton>
        <GGButton
          as={Link}
          href="/login"
          variant="ghost"
          size="sm"
          className="self-center font-mono text-[11px] tracking-[1px]"
        >
          ← Wróć do logowania
        </GGButton>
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
        setTimeout(() => router.push('/login'), 2500)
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
          Za chwilę zostaniesz przekierowany do strony logowania…
        </AuthText>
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
          <GGField
            id="password"
            label="Nowe hasło"
            type={showPass ? 'text' : 'password'}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            placeholder="min. 6 znaków"
            className="pr-11"
            trailing={
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                aria-label={showPass ? 'Ukryj hasło' : 'Pokaż hasło'}
                aria-pressed={showPass}
                className="cursor-pointer border-0 bg-transparent p-0 leading-none"
                tabIndex={-1}
              >
                <GGIcon
                  group="object"
                  name="sunglasses"
                  size={22}
                  className={showPass ? 'opacity-100' : 'opacity-60'}
                />
              </button>
            }
          />
          {password.length > 0 && <GGStrengthMeter score={strength} />}
        </div>

        <GGField
          id="confirm"
          label="Powtórz nowe hasło"
          type={showPass ? 'text' : 'password'}
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="jeszcze raz"
        />

        <div className="flex flex-col gap-1.5 border-[2px] border-dashed border-[var(--gg-sketch)] px-3 py-3">
          <span className="gg-meta">Wymagania</span>
          <Requirement ok={longEnough}>min. 6 znaków</Requirement>
          <Requirement ok={matches}>oba pola z tym samym hasłem</Requirement>
        </div>

        <AuthSubmit type="submit" tone="cyan" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Zapisywanie…
            </>
          ) : (
            'Zapisz nowe hasło'
          )}
        </AuthSubmit>
      </form>

      <GGButton
        as={Link}
        href="/login"
        variant="ghost"
        size="sm"
        className="self-center font-mono text-[11px] tracking-[1px]"
      >
        ← Wróć do logowania
      </GGButton>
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
