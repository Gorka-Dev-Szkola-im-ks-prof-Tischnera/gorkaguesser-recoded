'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGIcon, GGSticker } from '@/components/gg'
import {
  AuthBanner,
  AuthCard,
  AuthField,
  AuthHeading,
  AuthLinkButton,
  AuthSteps,
  AuthSubmit,
  AuthText,
} from '../_components/AuthKit'

/**
 * "Nie pamiętam hasła" for password accounts.
 *
 * The answer is the same whether or not an account has that address (the
 * route never says which), so the success card says "if an account exists".
 * A school (GorkaAPI) account has no password here at all; the note under the
 * form sends those players back to the school login instead.
 */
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
      const data = await res.json().catch(() => ({}))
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
        <GGSticker art="blobCelebrate" rotate={-6} float={3.8} className="w-24 self-center" />
        <AuthHeading tone="lime" className="text-center">
          Sprawdź skrzynkę!
        </AuthHeading>
        <AuthBanner tone="lime" icon={<GGIcon group="fun" name="checkmark" size={26} />}>
          Jeśli konto z tym adresem istnieje, link już poleciał.
        </AuthBanner>
        <AuthSteps
          steps={[
            { title: 'Otwórz maila od Górka Guesser', body: 'Nie ma? Zajrzyj do spamu i ofert.' },
            { title: 'Kliknij link w ciągu 30 minut', body: 'Potem wygasa i trzeba wysłać nowy.' },
            { title: 'Ustaw nowe hasło i zaloguj się' },
          ]}
        />
        <AuthLinkButton href="/login?haslo=1">← Wróć do logowania</AuthLinkButton>
      </AuthCard>
    )
  }

  return (
    <AuthCard label="Bez paniki" tone="purple" blob="blobSad" tilt="-rotate-[0.5deg]">
      <div className="flex flex-col gap-1.5">
        <AuthHeading tone="purple">Nie pamiętam hasła</AuthHeading>
        <AuthText>
          Podaj e-mail swojego konta. Wyślemy link do ustawienia nowego hasła, ważny 30 minut.
        </AuthText>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField
          id="email"
          type="email"
          label="E-mail konta"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          inputMode="email"
          placeholder="gracz@buziaczek.pl"
        />

        <AuthSubmit type="submit" tone="purple" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Wysyłanie…
            </>
          ) : (
            'Wyślij link'
          )}
        </AuthSubmit>
      </form>

      <div className="flex items-start gap-2.5 border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3 py-2.5">
        <GGIcon group="object" name="backpack" size={24} className="mt-0.5" />
        <p className="m-0 font-ui text-[13px] leading-snug text-[var(--gg-muted)]">
          Logujesz się szkolnym kontem? Ono nie ma tu hasła. Wróć i kliknij „Zaloguj szkolnym
          kontem”, a hasło zmienisz na stronie GorkaAPI.
        </p>
      </div>

      <AuthLinkButton href="/login">← Wróć do logowania</AuthLinkButton>
    </AuthCard>
  )
}
