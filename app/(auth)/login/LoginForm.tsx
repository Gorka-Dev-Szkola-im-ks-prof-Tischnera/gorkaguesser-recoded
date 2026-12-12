'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGIcon } from '@/components/gg'
import { ggArt, ggSvg } from '@/lib/ggAssets'
import { GorkaApiButton } from '@/features/auth/gorkaapi/GorkaApiButton'
import { gorkaApiErrorMessage } from '@/features/auth/gorkaapi/messages'
import type { GorkaApiPopupResult } from '@/features/auth/gorkaapi/openGorkaApiPopup'
import { safeReturnTo } from '@/lib/gorkaapi/returnTo'
import {
  AuthBanner,
  AuthCard,
  AuthDivider,
  AuthField,
  AuthHeading,
  AuthInlineLink,
  AuthLinkButton,
  AuthRevealButton,
  AuthSubmit,
  AuthSwitch,
  AuthText,
} from '../_components/AuthKit'
import { AuthDisclosure } from '../_components/AuthDisclosure'
import { WizardLink } from '../_components/WizardLink'
import { EmailTakenHelp } from '../_components/EmailTakenHelp'

/** One banner at a time: a GorkaAPI code, or the password form's own failure. */
type LoginProblem = { kind: 'gorkaapi'; code: string } | { kind: 'password' }

/**
 * The login screen, school account first.
 *
 *   1. "Zaloguj szkolnym kontem": the GorkaAPI button, big, at the top.
 *   2. "Pierwszy raz? Pokaż krok po kroku": GorkaAPI's /pomoc wizard.
 *   3. "Mam stare konto GórkaGuesser": the username and password form,
 *      folded away. Old password accounts keep logging in here for good.
 *   4. "Graj jako gość": straight to /guest-game.
 *
 * When this deploy has no GorkaAPI the password form is the only way in, so
 * it starts open and the school button is replaced with a note.
 */
export function LoginForm({
  gorkaApiEnabled,
  helpUrl,
}: {
  gorkaApiEnabled: boolean
  helpUrl: string | null
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const usernameRef = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  // When the popup was blocked (or this is a phone) the flow took over this
  // tab, so a failure comes back in the query string rather than over the
  // channel. That code is read straight from the URL during render; `problem`
  // only holds what happened on this page since, and wins once it is set.
  // `undefined` means nothing has happened here yet, so the query decides;
  // `null` means this page cleared it (a new attempt started).
  const queryCode = searchParams.get('gorkaapi')
  const [problem, setProblem] = useState<LoginProblem | null | undefined>(undefined)
  const shown: LoginProblem | null =
    problem === undefined ? (queryCode ? { kind: 'gorkaapi', code: queryCode } : null) : problem

  // Open from the start when there is nothing else to press, when a page sent
  // the player here for the password form on purpose (`?haslo=1`), or right
  // after a classic e-mail verification, which only password accounts get.
  const [passwordOpen, setPasswordOpen] = useState(
    () =>
      !gorkaApiEnabled ||
      searchParams.get('haslo') === '1' ||
      searchParams.get('verified') === '1',
  )

  // Only follow same-origin relative paths to prevent open redirects. Both ways
  // in (the password form and the GorkaAPI popup) land here so the rule cannot
  // drift between them, which is why this imports the one the server half of
  // the flow uses rather than keeping a second copy. The check this replaced
  // rejected `//evil.example` but let `/\evil.example` through, and a browser
  // resolves both to another origin, so a crafted `?callbackUrl=` turned a real
  // login into a hard navigation off the site.
  const destination = useCallback(
    () => safeReturnTo(searchParams.get('callbackUrl')),
    [searchParams],
  )

  const onGorkaApiResult = useCallback(
    (result: GorkaApiPopupResult) => {
      if (result.status === 'ok') {
        router.push(destination())
        router.refresh()
        return
      }
      setProblem({ kind: 'gorkaapi', code: result.code ?? 'unknown' })
    },
    [router, destination],
  )

  // A toast is an external system, not React state, so this effect only
  // reports; it never sets state.
  useEffect(() => {
    if (searchParams.get('verified') === '1') {
      toast.success('E-mail zweryfikowany! Możesz się teraz zalogować.')
    }
  }, [searchParams])

  /** "Zaloguj się hasłem" from the email_taken help: open the form, then type. */
  const openPasswordForm = useCallback(() => {
    setPasswordOpen(true)
    // The panel is `inert` until the state above has rendered; a frame later
    // it is not, and the field can take focus.
    window.requestAnimationFrame(() => {
      window.setTimeout(() => usernameRef.current?.focus(), 0)
    })
  }, [])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setLoading(true)
    setProblem(null)
    try {
      const result = await signIn('credentials', {
        username: data.get('username'),
        password: data.get('password'),
        redirect: false,
      })
      if (result?.error) {
        setProblem({ kind: 'password' })
      } else {
        router.push(destination())
        router.refresh()
      }
    } finally {
      setLoading(false)
    }
  }

  const banner =
    shown?.kind === 'gorkaapi' && shown.code === 'email_taken' ? (
      <EmailTakenHelp onUsePassword={openPasswordForm} />
    ) : shown ? (
      <AuthBanner
        tone="pink"
        role="alert"
        icon={
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={ggArt('blobShocked')}
            alt=""
            aria-hidden
            draggable={false}
            className="w-10 flex-none select-none"
          />
        }
      >
        {shown.kind === 'password'
          ? 'Nieprawidłowa nazwa użytkownika lub hasło.'
          : gorkaApiErrorMessage(shown.code)}
      </AuthBanner>
    ) : null

  return (
    <AuthCard label="Graj z kontem" tone="yellow" blob="blobIdle" tilt="-rotate-[0.6deg]">
      <div className="flex flex-col gap-1.5">
        <AuthHeading tone="pink">Zaloguj się</AuthHeading>
        {gorkaApiEnabled && (
          <AuthText>Szkolnym kontem, jednym kliknięciem. Bez kolejnego hasła.</AuthText>
        )}
      </div>

      {shown?.kind === 'gorkaapi' && banner}

      {gorkaApiEnabled ? (
        <div className="flex flex-col gap-1">
          <GorkaApiButton
            intent="login"
            returnTo={destination()}
            onResult={onGorkaApiResult}
            label="Zaloguj szkolnym kontem"
            sublabel="GorkaAPI · Twój szkolny mail"
            size="lg"
            block
          />
          {helpUrl && <WizardLink href={helpUrl} />}
        </div>
      ) : (
        <AuthBanner tone="yellow" icon={<GGIcon group="object" name="key" size={26} />}>
          Logowanie szkolnym kontem jest teraz wyłączone. Zaloguj się nazwą i hasłem poniżej.
        </AuthBanner>
      )}

      <AuthDivider label="albo" />

      <AuthDisclosure
        open={passwordOpen}
        onOpenChange={setPasswordOpen}
        title="Mam stare konto GórkaGuesser"
        icon={<GGIcon group="object" name="key" size={26} />}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <AuthText className="text-[14px]">
            Konto założone kiedyś nazwą i hasłem działa dalej. Po zalogowaniu możesz je połączyć
            ze szkolnym kontem w Profilu.
          </AuthText>
          <AuthField
            ref={usernameRef}
            id="username"
            name="username"
            label="Nazwa użytkownika"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="gracz_2137"
          />

          <div className="flex flex-col gap-0.5">
            <AuthField
              id="password"
              name="password"
              label="Hasło"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="pr-14"
              trailing={
                <AuthRevealButton shown={showPassword} onToggle={() => setShowPassword(!showPassword)} />
              }
            />
            <div className="flex justify-end">
              <AuthInlineLink href="/forgot-password" className="text-[13px]">
                Nie pamiętam hasła
              </AuthInlineLink>
            </div>
          </div>

          {shown?.kind === 'password' && banner}

          <AuthSubmit type="submit" tone="pink" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Logowanie…
              </>
            ) : (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ggSvg('log-in')}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="w-[18px] invert"
                />
                Wchodzę
              </>
            )}
          </AuthSubmit>
        </form>
      </AuthDisclosure>

      <div className="flex flex-col gap-1.5">
        <AuthLinkButton
          href="/guest-game"
          icon={<GGIcon group="emoji" name="ghost" size={24} />}
        >
          Graj jako gość
        </AuthLinkButton>
        <p className="m-0 text-center font-ui text-[13px] leading-snug text-[var(--gg-meta)]">
          Bez konta wynik nie trafia do rankingu i nie zbierasz XP ani monet.
        </p>
      </div>

      <AuthSwitch>
        <span>Nie masz konta?</span>
        <Link
          href="/register"
          className="inline-flex min-h-11 items-center font-ui text-[14px] font-bold text-[var(--gg-pink-text)] underline decoration-wavy underline-offset-4"
        >
          Załóż konto
        </Link>
      </AuthSwitch>
    </AuthCard>
  )
}
