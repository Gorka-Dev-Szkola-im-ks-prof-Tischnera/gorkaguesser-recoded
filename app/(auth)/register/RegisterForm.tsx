'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { GGField, GGIcon, GGStrengthMeter } from '@/components/gg'
import { cn } from '@/lib/utils'
import { GorkaApiButton } from '@/features/auth/gorkaapi/GorkaApiButton'
import { gorkaApiErrorMessage } from '@/features/auth/gorkaapi/messages'
import type { GorkaApiPopupResult } from '@/features/auth/gorkaapi/openGorkaApiPopup'
import {
  AuthCard,
  AuthCountChip,
  AuthDivider,
  AuthHeading,
  AuthSubmit,
  AuthSwitch,
} from '../_components/AuthKit'

function getPasswordStrength(password: string): number {
  let score = 0
  if (password.length >= 8) score++
  if (/\d/.test(password)) score++
  if (/[^a-zA-Z0-9]/.test(password)) score++
  if (password.length >= 12) score++
  return score
}

export function RegisterForm({ gorkaApiEnabled }: { gorkaApiEnabled: boolean }) {
  const router = useRouter()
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
  const confirmMatch = confirmTouched && confirmValue.length > 0
    ? confirmValue === password
    : null

  /**
   * Signing up through GorkaAPI is the `login` intent: the callback creates the
   * account when no link and no matching e-mail exist, so the only difference
   * from the login screen is the wording on the button.
   *
   * A toast rather than a banner, unlike /login. When the popup is blocked the
   * flow takes over the tab, and the done page sends a failed `login` back to
   * `/login?gorkaapi=…` — never here — so this page has no query string to read
   * and nothing to render a banner from.
   */
  const onGorkaApiResult = useCallback(
    (result: GorkaApiPopupResult) => {
      if (result.status === 'ok') {
        router.push('/')
        router.refresh()
        return
      }
      toast.error(gorkaApiErrorMessage(result.code))
    },
    [router],
  )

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
      label="Nowy na Górce"
      tone="lime"
      blob="blobCelebrate"
      blobClassName="-top-[3.75rem] right-3 w-20 sm:w-[100px]"
      tilt="rotate-[0.5deg]"
      bodyClassName="gap-3.5"
    >
      <AuthHeading tone="lime">Zarejestruj się</AuthHeading>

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
          onChange={(e) => setConfirmValue(e.target.value)}
          onBlur={() => setConfirmTouched(true)}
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

        {/* ToS */}
        <div className="flex items-start gap-2.5">
          <input
            type="checkbox"
            id="terms"
            required
            className="mt-px h-[17px] w-[17px] flex-none cursor-pointer appearance-none border-[3px] border-[var(--gg-sketch)] bg-transparent shadow-[2px_2px_0_var(--gg-shadow)] transition-colors checked:border-[var(--gg-edge)] checked:bg-[var(--gg-lime)]"
          />
          <label
            htmlFor="terms"
            className="cursor-pointer select-none font-ui text-[12px] leading-[1.45] text-[var(--gg-muted)]"
          >
            Akceptuję{' '}
            <Link href="/terms" target="_blank" className="text-[var(--gg-link)] underline decoration-wavy">
              Warunki korzystania
            </Link>{' '}
            i{' '}
            <Link href="/privacy" target="_blank" className="text-[var(--gg-link)] underline decoration-wavy">
              Politykę prywatności
            </Link>
          </label>
        </div>

        {/* Cloudflare Turnstile — free, no usage caps */}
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

        <AuthSubmit type="submit" tone="lime" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Tworzenie konta…
            </>
          ) : (
            'Zarejestruj się kontem Górka Guesser'
          )}
        </AuthSubmit>
      </form>

      {gorkaApiEnabled && (
        <>
          <AuthDivider label="albo" />
          <GorkaApiButton
            intent="login"
            returnTo="/"
            onResult={onGorkaApiResult}
            label="Zarejestruj się przez GorkaAPI"
            confirmTitle="Załóż konto przez GorkaAPI?"
            confirmLead="Otworzy się okienko GorkaAPI, gdzie potwierdzisz to swoim kontem szkolnym. Konto w Górka Guesser założymy za Ciebie — bez formularza i bez drugiego hasła."
            confirmCta="Tak, zakładam konto"
            block
          />
        </>
      )}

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
