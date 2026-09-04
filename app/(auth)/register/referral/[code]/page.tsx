'use client'

import { useRef, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { GGField, GGIcon, GGStrengthMeter } from '@/components/gg'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'
import {
  AuthCard,
  AuthCountChip,
  AuthHeading,
  AuthSubmit,
  AuthSwitch,
} from '../../../_components/AuthKit'

function getPasswordStrength(password: string): number {
  let score = 0
  if (password.length >= 8) score++
  if (/\d/.test(password)) score++
  if (/[^a-zA-Z0-9]/.test(password)) score++
  if (password.length >= 12) score++
  return score
}

export default function ReferralRegisterPage() {
  const router = useRouter()
  const params = useParams()
  const referralCode = typeof params.code === 'string' ? params.code : ''

  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmValue, setConfirmValue] = useState('')
  const [confirmTouched, setConfirmTouched] = useState(false)
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  // Handle on the widget, so a failed submit can ask for a fresh token. A
  // Turnstile token is single-use: once the server has checked it, the
  // widget still shows its green tick but the token is spent, and re-sending
  // it fails siteverify. Clearing the state alone left exactly that: a tick
  // on screen and "confirm you are not a robot" on the next click.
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
          referralCode,
          captchaToken: token,
        }),
      })
      const json = await res.json()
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
    <AuthCard
      label="Zaproszenie"
      tone="lime"
      blob="blobCelebrate"
      blobClassName="-top-[3.75rem] right-3 w-20 sm:w-[100px]"
      tilt="rotate-[0.5deg]"
      bodyClassName="gap-3.5"
    >
      <AuthHeading tone="lime">Zarejestruj się</AuthHeading>

      {/* Referral invite banner */}
      <div className="flex -rotate-[0.8deg] items-start gap-2.5 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3 py-2.5 shadow-[3px_3px_0_var(--gg-shadow)]">
        <GGIcon group="fun" name="gift" size={26} className="mt-0.5" />
        <div className="flex flex-col gap-1.5 text-[#141118]">
          <span className="font-ui text-[13px] font-bold leading-[1.35]">
            Zaproszenie od <strong className="underline decoration-wavy">{referralCode}</strong> —
            zagraj 10 gier lub 1h, a oboje dostaniecie nagrody!
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-1.5 py-px font-mono text-[9px] font-bold tracking-[1px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggArt('coin')} alt="" aria-hidden draggable={false} className="w-3.5" />
              +50 monet
            </span>
            <span className="inline-flex items-center gap-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-1.5 py-px font-mono text-[9px] font-bold tracking-[1px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggArt('gem')} alt="" aria-hidden draggable={false} className="w-3.5" />
              +10 gemów
            </span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {/* Tag (username) */}
        <GGField
          id="username"
          name="username"
          label="Tag (unikalny, bez spacji)"
          aria-label="Tag (unikalny, bez spacji)"
          hint="Używany do logowania. Nie można zmienić."
          required
          minLength={3}
          maxLength={20}
          pattern="[a-zA-Z0-9_]+"
          title="Tylko litery, cyfry i _"
          autoFocus
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="gracz_2137"
          leading="@"
          className="pr-16"
          trailing={<AuthCountChip over={username.length > 18}>{username.length}/20</AuthCountChip>}
        />

        {/* Display name */}
        <GGField
          id="displayName"
          name="displayName"
          label="Nazwa wyświetlana"
          aria-label="Nazwa wyświetlana"
          hint="Widoczna publicznie. Możesz ją zmienić."
          required
          minLength={1}
          maxLength={32}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Jak mamy Cię wołać?"
          className="pr-16 font-ui text-[14px] font-bold"
          trailing={<AuthCountChip over={displayName.length > 28}>{displayName.length}/32</AuthCountChip>}
        />

        {/* Email */}
        <GGField
          id="email"
          name="email"
          type="email"
          label="E-mail"
          required
          placeholder="gracz@buziaczek.pl"
        />

        {/* Password + strength */}
        <div className="flex flex-col gap-2">
          <GGField
            id="password"
            name="password"
            label="Hasło"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="min. 8 znaków"
            className="pr-11"
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Ukryj hasło' : 'Pokaż hasło'}
                aria-pressed={showPassword}
                className="cursor-pointer border-0 bg-transparent p-0 leading-none"
                tabIndex={-1}
              >
                <GGIcon
                  group="object"
                  name="sunglasses"
                  size={22}
                  className={showPassword ? 'opacity-100' : 'opacity-60'}
                />
              </button>
            }
          />
          {password.length > 0 && <GGStrengthMeter score={strength} />}
        </div>

        {/* Confirm password */}
        <GGField
          id="confirmPassword"
          name="confirmPassword"
          label="Powtórz hasło"
          type={showConfirm ? 'text' : 'password'}
          required
          value={confirmValue}
          onFocus={() => setConfirmTouched(true)}
          onChange={(e) => setConfirmValue(e.target.value)}
          placeholder="jeszcze raz"
          error={confirmMatch === false ? 'Hasła nie są identyczne' : undefined}
          className={cn('pr-16', confirmMatch === true && 'border-solid border-[var(--gg-lime)]')}
          trailing={
            <span className="flex items-center gap-1.5">
              {confirmMatch !== null && (
                <GGIcon group="fun" name={confirmMatch ? 'checkmark' : 'cross'} size={16} />
              )}
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                aria-label={showConfirm ? 'Ukryj hasło' : 'Pokaż hasło'}
                aria-pressed={showConfirm}
                className="cursor-pointer border-0 bg-transparent p-0 leading-none"
                tabIndex={-1}
              >
                <GGIcon
                  group="object"
                  name="sunglasses"
                  size={22}
                  className={showConfirm ? 'opacity-100' : 'opacity-60'}
                />
              </button>
            </span>
          }
        />

        {/* Cloudflare Turnstile */}
        <div className="flex justify-center">
          <Turnstile
            ref={turnstileRef}
            siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
            onSuccess={(token) => setCaptchaToken(token)}
            onExpire={() => setCaptchaToken(null)}
            onError={() => setCaptchaToken(null)}
            options={{ theme: 'dark' }}
          />
        </div>

        <AuthSubmit type="submit" tone="lime" disabled={loading || confirmMatch === false}>
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ggIcon('fun', 'gift')}
                alt=""
                aria-hidden
                draggable={false}
                className="w-5"
              />
              Zakładam konto
            </>
          )}
        </AuthSubmit>
      </form>

      <AuthSwitch>
        Masz już konto?{' '}
        <Link
          href="/login"
          className="font-ui text-[13px] font-bold text-[var(--gg-pink)] underline decoration-wavy"
        >
          Zaloguj się
        </Link>
      </AuthSwitch>
    </AuthCard>
  )
}
