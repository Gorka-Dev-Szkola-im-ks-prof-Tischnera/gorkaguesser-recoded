'use client'

import { useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGButton, GGField, GGIcon, GGSticker } from '@/components/gg'
import {
  AuthBanner,
  AuthCard,
  AuthHeading,
  AuthSubmit,
  AuthText,
} from '../_components/AuthKit'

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

  if (sent) {
    return (
      <AuthCard label="Poleciało" tone="lime" tilt="-rotate-[0.5deg]">
        <GGSticker art="blobCelebrate" rotate={-6} float={3.8} className="w-24 self-start" />
        <AuthHeading tone="lime">Sprawdź skrzynkę!</AuthHeading>
        <AuthBanner tone="lime" icon={<GGIcon group="fun" name="checkmark" size={24} />}>
          Jeśli konto z tym adresem istnieje, link już poleciał. Sprawdź też spam.
        </AuthBanner>
        <AuthText>Link do resetowania hasła wygasa po 30 minutach.</AuthText>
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

  return (
    <AuthCard label="Bez paniki" tone="purple" tilt="-rotate-[0.5deg]">
      <GGSticker art="blobSad" rotate={-8} float={3.8} className="w-[88px] self-start" />
      <AuthHeading tone="purple">Zapomniane hasło</AuthHeading>
      <AuthText>
        Podaj e-mail konta. Wyślemy link do ustawienia nowego hasła — ważny 30 minut.
      </AuthText>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <GGField
          id="email"
          type="email"
          label="E-mail"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          autoFocus
          placeholder="gracz@buziaczek.pl"
        />

        <AuthSubmit type="submit" tone="purple" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Wysyłanie…
            </>
          ) : (
            'Wyślij link'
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
