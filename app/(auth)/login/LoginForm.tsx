'use client'

import { useState, useEffect, useCallback } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { GGButton, GGField, GGIcon, GGModal, GGSticker } from '@/components/gg'
import { ggArt, ggSvg } from '@/lib/ggAssets'
import { gorkaApiErrorMessage } from '@/features/auth/gorkaapi/messages'
import { useGorkaApiPopup } from '@/features/auth/gorkaapi/useGorkaApiPopup'
import { safeReturnTo } from '@/lib/gorkaapi/returnTo'
import {
  AuthBanner,
  AuthCard,
  AuthDivider,
  AuthHeading,
  AuthSubmit,
  AuthSwitch,
} from '../_components/AuthKit'

const SHOW_BETA_NOTICE = false

const GUEST_LIMITS = [
  'Wyniki nie będą zapisane',
  'Nie trafisz do rankingu',
  'Nie zdobędziesz XP ani monet',
  'Nie możesz dodawać lokacji',
  'Nie możesz pisać na czacie (tryb versus)',
]

export function LoginForm({ gorkaApiEnabled }: { gorkaApiEnabled: boolean }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [guestModal, setGuestModal] = useState(false)
  const [privacyModal, setPrivacyModal] = useState(false)
  const [betaExpanded, setBetaExpanded] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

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

  const gorkaApi = useGorkaApiPopup({
    intent: 'login',
    returnTo: destination(),
    onResult: (result) => {
      if (result.status === 'ok') {
        router.push(destination())
        router.refresh()
        return
      }
      setLoginError(gorkaApiErrorMessage(result.code))
    },
  })

  useEffect(() => {
    if (searchParams.get('verified') === '1') {
      toast.success('E-mail zweryfikowany! Możesz się teraz zalogować.')
    }
    // When the popup was blocked the flow took over this tab, so a failure
    // comes back in the query string rather than over the channel. Same banner
    // either way.
    const gorkaApiCode = searchParams.get('gorkaapi')
    if (gorkaApiCode) setLoginError(gorkaApiErrorMessage(gorkaApiCode))
  }, [searchParams])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setLoading(true)
    setLoginError(null)
    try {
      const result = await signIn('credentials', {
        username: data.get('username'),
        password: data.get('password'),
        redirect: false,
      })
      if (result?.error) {
        toast.error('Nieprawidłowa nazwa użytkownika lub hasło')
        setLoginError('Nieprawidłowa nazwa użytkownika lub hasło.')
      } else {
        router.push(destination())
        router.refresh()
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {/* Back to home (accessible without an account) */}
      <Link
        href="/"
        className="gg-tape fixed left-4 top-4 z-30 bg-[var(--gg-halo)] text-[#141118] no-underline shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] transition-transform hover:-translate-y-0.5"
      >
        ← Strona główna
      </Link>

      <AuthCard label="Witaj z powrotem" tone="yellow" blob="blobIdle" tilt="-rotate-[0.6deg]">
        <AuthHeading tone="pink">Zaloguj się</AuthHeading>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <GGField
            id="username"
            name="username"
            label="Nazwa użytkownika"
            required
            autoComplete="username"
            autoFocus
            placeholder="gracz_2137"
          />

          <div className="flex flex-col gap-1.5">
            <GGField
              id="password"
              name="password"
              label="Hasło"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="••••••••"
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
            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                className="font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-link)] underline decoration-wavy hover:text-[var(--gg-pink)]"
              >
                Nie pamiętam hasła
              </Link>
            </div>
          </div>

          {loginError && (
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
                  className="w-9 flex-none select-none"
                />
              }
            >
              {loginError}
            </AuthBanner>
          )}

          <AuthSubmit type="submit" tone="pink" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Logowanie…
              </>
            ) : (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ggSvg('log-in')}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="w-[17px] invert"
                />
                Wchodzę
              </>
            )}
          </AuthSubmit>
        </form>

        <AuthDivider label="albo" />

        {gorkaApiEnabled &&
          (gorkaApi.pending ? (
            <div className="flex flex-col gap-2">
              <GGButton
                type="button"
                variant="chrome"
                size="sm"
                disabled
                className="w-full py-3 font-ui text-[14px] font-bold tracking-[0.5px] normal-case"
              >
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Czekam na GorkaAPI…
              </GGButton>
              <GGButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={gorkaApi.cancel}
                className="self-center font-mono tracking-[1px]"
              >
                Anuluj
              </GGButton>
            </div>
          ) : (
            /* `gorkaApi.start` goes straight on the handler: it opens the popup
               synchronously, and anything awaited first would get it blocked. */
            <GGButton
              type="button"
              variant="chrome"
              size="sm"
              onClick={gorkaApi.start}
              className="w-full py-3 font-ui text-[14px] font-bold tracking-[0.5px] normal-case"
            >
              <GGIcon group="object" name="backpack" size={19} />
              Zaloguj przez GorkaAPI
            </GGButton>
          ))}

        <GGButton
          type="button"
          variant="chrome"
          size="sm"
          onClick={() => setGuestModal(true)}
          className="w-full py-3 font-ui text-[14px] font-bold tracking-[0.5px] normal-case"
        >
          <GGIcon group="emoji" name="ghost" size={19} />
          Gram jako gość
        </GGButton>

        <AuthSwitch>
          Nie masz konta?{' '}
          <Link
            href="/register"
            className="font-ui text-[13px] font-bold text-[var(--gg-pink)] underline decoration-wavy"
          >
            Zarejestruj się
          </Link>
        </AuthSwitch>

        <div className="flex flex-wrap justify-center gap-4 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
          <Link href="/terms" className="no-underline hover:text-[var(--gg-pink)]">
            Warunki korzystania
          </Link>
          <button
            type="button"
            onClick={() => setPrivacyModal(true)}
            className="cursor-pointer border-0 bg-transparent p-0 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)] hover:text-[var(--gg-pink)]"
          >
            Polityka prywatności
          </button>
        </div>

        {/* ── BETA NOTICE — remove by setting SHOW_BETA_NOTICE = false ── */}
        {SHOW_BETA_NOTICE && (
          <div>
            <button
              type="button"
              onClick={() => setBetaExpanded((v) => !v)}
              className="flex w-full cursor-pointer items-center gap-2 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)]"
            >
              <GGIcon group="ui" name="bubble-alert" size={16} />
              <span className="flex-1 text-left">Jesteś w Otwartej Becie</span>
              {betaExpanded ? (
                <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden />
              )}
            </button>
            <AnimatePresence>
              {betaExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="flex flex-col gap-2 border-[3px] border-t-0 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3 pb-3 pt-2 font-ui text-[12px] leading-relaxed text-[var(--gg-muted)]">
                    <p className="m-0">Jeszcze nie ma Discorda i nie wszystko działa w 100%.</p>
                    <p className="m-0">
                      Pełne wydanie zostanie ogłoszone w szkole — prawdopodobnie w tym samym miejscu,
                      gdzie znalazłeś naklejkę lub plakat!
                    </p>
                    <p className="m-0">
                      Dziękujemy za odwiedziny! Twój feedback jest dla nas bardzo ważny — napisz do
                      nas w zakładce <span className="font-bold text-[var(--gg-ink)]">Kontakt</span>.
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </AuthCard>

      {/* Guest mode modal */}
      {guestModal && (
        <GGModal
          title="Tryb gościa"
          onClose={() => setGuestModal(false)}
          footer={
            <div className="flex w-full flex-col gap-2">
              <AuthSubmit type="button" tone="pink" onClick={() => router.push('/guest-game')}>
                Okej, rozumiem!
              </AuthSubmit>
              <GGButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setGuestModal(false)}
                className="self-center font-mono tracking-[1px]"
              >
                ← Powrót
              </GGButton>
            </div>
          }
        >
          <div className="flex flex-col gap-4 p-5">
            <div className="flex items-center gap-3">
              <GGSticker art="blobNervous" rotate={-6} className="w-16 flex-none" />
              <p className="m-0 font-ui text-[14px] leading-[1.5] text-[var(--gg-muted)]">
                Możesz grać bez konta, ale pamiętaj:
              </p>
            </div>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {GUEST_LIMITS.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 font-ui text-[13px] text-[var(--gg-ink)]"
                >
                  <GGIcon group="fun" name="cross" size={15} className="mt-0.5" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </GGModal>
      )}

      {/* Privacy policy modal */}
      {privacyModal && (
        <GGModal title="Polityka prywatności" width={560} onClose={() => setPrivacyModal(false)}>
          <div className="flex flex-col gap-5 p-5">
            <span className="gg-meta">Ostatnia aktualizacja: marzec 2026</span>
            <div className="flex flex-col gap-5 font-ui text-[13px] leading-[1.55] text-[var(--gg-muted)]">
              <section className="flex flex-col gap-2">
                <PolicyHeading>1. Jakie dane zbieramy</PolicyHeading>
                <ul className="m-0 list-disc pl-5">
                  <li>
                    <PolicyTerm>Konto:</PolicyTerm> nazwa użytkownika, adres e-mail, hasło
                    (zaszyfrowane).
                  </li>
                  <li>
                    <PolicyTerm>Aktywność:</PolicyTerm> wyniki rund, punkty, monety, gemy, poziom.
                  </li>
                  <li>
                    <PolicyTerm>Treści:</PolicyTerm> zdjęcia panoramiczne przesłane przez
                    użytkownika.
                  </li>
                  <li>
                    <PolicyTerm>Avatar:</PolicyTerm> opcjonalne zdjęcie profilowe.
                  </li>
                </ul>
              </section>
              <section className="flex flex-col gap-2">
                <PolicyHeading>2. Jak używamy danych</PolicyHeading>
                <ul className="m-0 list-disc pl-5">
                  <li>Do obsługi konta i uwierzytelnienia.</li>
                  <li>Do wyświetlania tabeli wyników i statystyk gry.</li>
                  <li>Do moderacji przesłanych treści.</li>
                </ul>
              </section>
              <section className="flex flex-col gap-2">
                <PolicyHeading>3. Udostępnianie danych</PolicyHeading>
                <p className="m-0">
                  Dane nie są udostępniane podmiotom trzecim. Nazwa użytkownika i statystyki są
                  widoczne publicznie w tabeli wyników.
                </p>
              </section>
              <section className="flex flex-col gap-2">
                <PolicyHeading>4. Pliki cookie</PolicyHeading>
                <p className="m-0">
                  Używamy wyłącznie sesyjnych plików cookie niezbędnych do logowania. Brak ciasteczek
                  śledzących.
                </p>
              </section>
              <section className="flex flex-col gap-2">
                <PolicyHeading>5. Usunięcie danych</PolicyHeading>
                <p className="m-0">
                  Aby usunąć konto, skontaktuj się z administratorem serwisu.
                </p>
              </section>
            </div>
          </div>
        </GGModal>
      )}
    </>
  )
}

function PolicyHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3
      className="m-0 font-display text-[15px] uppercase tracking-[1px] text-[var(--gg-ink)]"
      style={{ textShadow: '2px 2px 0 var(--gg-yellow)' }}
    >
      {children}
    </h3>
  )
}

function PolicyTerm({ children }: { children: React.ReactNode }) {
  return <strong className="font-ui font-bold text-[var(--gg-ink)]">{children}</strong>
}
