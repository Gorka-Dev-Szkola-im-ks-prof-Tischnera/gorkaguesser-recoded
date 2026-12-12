'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { GGIcon, GGStrengthMeter } from '@/components/gg'
import { cn } from '@/lib/utils'
import {
  AuthCountChip,
  AuthField,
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

/**
 * The classic username + password sign-up.
 *
 * Only rendered when the deploy sets CLASSIC_REGISTRATION=on; POST
 * /api/auth/register answers 410 otherwise, so hiding this form is a courtesy
 * and not the gate. Everything the old form did is kept: Turnstile with a
 * fresh token after every failed submit, the password confirmation, the terms
 * checkbox, and the referral code when the page has one.
 */
export function ClassicRegisterForm({ referralCode }: { referralCode: string | null }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmValue, setConfirmValue] = useState('')
  const [confirmTouched, setConfirmTouched] = useState(false)
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  // Handle on the widget, so a failed submit can ask for a fresh token. A
  // Turnstile token is single-use: once the server has checked it, the
  // widget still shows its green tick but the token is spent, and re-sending
  // it fails siteverify.
  const turnstileRef = useRef<TurnstileInstance | undefined>(undefined)

  const strength = getPasswordStrength(password)
  const confirmMatch = confirmTouched && confirmValue.length > 0 ? confirmValue === password : null

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    if (data.get('password') !== data.get('confirmPassword')) {
      toast.error('Hasła nie są identyczne')
      return
    }
    // The widget may hold a token the state missed (it refreshes itself when
    // one expires); otherwise start it over so the player gets a fresh one.
    const token = captchaToken ?? turnstileRef.current?.getResponse() ?? null
    if (!token) {
      toast.error('Potwierdź, że nie jesteś robotem')
      turnstileRef.current?.reset()
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: data.get('username'),
          displayName: data.get('displayName'),
          email: data.get('email'),
          password: data.get('password'),
          ...(referralCode ? { referralCode } : {}),
          captchaToken: token,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(json.error ?? 'Błąd rejestracji')
        // Whatever the reason, that token is spent now: get a new one.
        setCaptchaToken(null)
        turnstileRef.current?.reset()
      } else {
        if (json.mailFailed) {
          toast.error('Konto założone, ale kod nie wyszedł. Za chwilę kliknij "Wyślij kod ponownie".')
        }
        const email = data.get('email') as string
        router.push(`/verify-email?email=${encodeURIComponent(email)}`)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <AuthText className="text-[14px]">
        Konto tylko w tej grze, z własnym hasłem. Później możesz je połączyć ze szkolnym kontem w
        Profilu.
      </AuthText>

      <AuthField
        id="username"
        name="username"
        label="Tag (unikalny, bez spacji)"
        hint="Używany do logowania. Nie można go zmienić."
        required
        minLength={3}
        maxLength={20}
        pattern="[a-zA-Z0-9_]+"
        title="Tylko litery, cyfry i _"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="gracz_2137"
        leading="@"
        trailing={<AuthCountChip over={username.length > 18}>{username.length}/20</AuthCountChip>}
      />

      <AuthField
        id="displayName"
        name="displayName"
        label="Nazwa wyświetlana"
        hint="Widoczna publicznie. Możesz ją zmienić."
        required
        minLength={1}
        maxLength={32}
        autoComplete="nickname"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
        placeholder="Jak mamy Cię wołać?"
        trailing={<AuthCountChip over={displayName.length > 28}>{displayName.length}/32</AuthCountChip>}
      />

      <AuthField
        id="email"
        name="email"
        type="email"
        label="E-mail"
        required
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="gracz@buziaczek.pl"
      />

      <div className="flex flex-col gap-2">
        <AuthField
          id="password"
          name="password"
          label="Hasło"
          type={showPassword ? 'text' : 'password'}
          required
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="min. 8 znaków"
          className="pr-14"
          trailing={<AuthRevealButton shown={showPassword} onToggle={() => setShowPassword(!showPassword)} />}
        />
        {password.length > 0 && <GGStrengthMeter score={strength} />}
      </div>

      <AuthField
        id="confirmPassword"
        name="confirmPassword"
        label="Powtórz hasło"
        type={showPassword ? 'text' : 'password'}
        required
        autoComplete="new-password"
        value={confirmValue}
        onChange={(e) => setConfirmValue(e.target.value)}
        onBlur={() => setConfirmTouched(true)}
        placeholder="jeszcze raz"
        error={confirmMatch === false ? 'Hasła nie są identyczne' : undefined}
        className={cn('pr-12', confirmMatch === true && 'border-solid border-[var(--gg-lime)]')}
        trailing={
          confirmMatch !== null ? (
            <span className="flex h-11 w-11 items-center justify-center">
              <GGIcon group="fun" name={confirmMatch ? 'checkmark' : 'cross'} size={18} />
            </span>
          ) : undefined
        }
      />

      <label htmlFor="terms" className="flex min-h-11 cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          id="terms"
          required
          className="mt-0.5 h-6 w-6 flex-none cursor-pointer appearance-none border-[3px] border-[var(--gg-sketch)] bg-transparent shadow-[2px_2px_0_var(--gg-shadow)] transition-colors checked:border-[var(--gg-edge)] checked:bg-[var(--gg-lime)]"
        />
        <span className="select-none font-ui text-[14px] leading-[1.45] text-[var(--gg-muted)]">
          Akceptuję{' '}
          <Link href="/regulamin" target="_blank" className="text-[var(--gg-link)] underline decoration-wavy">
            Regulamin
          </Link>{' '}
          i{' '}
          <Link href="/privacy" target="_blank" className="text-[var(--gg-link)] underline decoration-wavy">
            Politykę prywatności
          </Link>
        </span>
      </label>

      <div className="flex justify-center">
        <Turnstile
          ref={turnstileRef}
          siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
          onSuccess={(token) => setCaptchaToken(token)}
          onExpire={() => setCaptchaToken(null)}
          onError={() => setCaptchaToken(null)}
          options={{ theme: 'auto' }}
        />
      </div>

      <AuthSubmit type="submit" tone="lime" disabled={loading || confirmMatch === false}>
        {loading ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Tworzenie konta…
          </>
        ) : (
          'Zakładam konto'
        )}
      </AuthSubmit>
    </form>
  )
}
