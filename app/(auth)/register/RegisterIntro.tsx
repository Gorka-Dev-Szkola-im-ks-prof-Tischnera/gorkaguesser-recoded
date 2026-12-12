'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { GGIcon } from '@/components/gg'
import { ggArt, ggIcon, type GGIconGroup } from '@/lib/ggAssets'
import { GorkaApiButton } from '@/features/auth/gorkaapi/GorkaApiButton'
import { gorkaApiErrorMessage } from '@/features/auth/gorkaapi/messages'
import type { GorkaApiPopupResult } from '@/features/auth/gorkaapi/openGorkaApiPopup'
import { storeReferral } from '@/features/auth/referralCode'
import {
  AuthBanner,
  AuthCard,
  AuthDivider,
  AuthHeading,
  AuthSteps,
  AuthSubheading,
  AuthSwitch,
  AuthText,
} from '../_components/AuthKit'
import { AuthDisclosure } from '../_components/AuthDisclosure'
import { WizardLink } from '../_components/WizardLink'
import { EmailTakenHelp } from '../_components/EmailTakenHelp'
import { ClassicRegisterForm } from './ClassicRegisterForm'

export interface RegisterIntroProps {
  gorkaApiEnabled: boolean
  /** GorkaAPI's /pomoc wizard, or null when this deploy has no issuer. */
  helpUrl: string | null
  /** CLASSIC_REGISTRATION=on: the password sign-up form is offered too. */
  classicEnabled: boolean
  /** A checked invite: the referrer's code and the name to thank them by. */
  referral: { code: string; name: string } | null
}

/** What an account gets you that a guest does not. Icons from the GG set. */
const PERKS: { icon: [GGIconGroup, string]; label: string }[] = [
  { icon: ['fun', 'trophy'], label: 'Ranking i wyniki' },
  { icon: ['ui', 'lightning-bolt'], label: 'XP i poziomy' },
  { icon: ['object', 'coin'], label: 'Monety i karnet' },
  { icon: ['emoji', 'fist-bump'], label: 'Versus z ekipą' },
  { icon: ['object', 'shopping-cart'], label: 'Sklep i ramki' },
  { icon: ['nature', 'map-pin'], label: 'Własne lokacje' },
]

const STEPS = [
  {
    title: 'Kliknij „Załóż konto szkolnym mailem”',
    body: 'Otworzy się GorkaAPI, szkolne logowanie Górki.',
  },
  {
    title: 'Podaj szkolny mail i wpisz kod',
    body: 'Kod przyjdzie na szkolną pocztę (nazwisko.imie@…).',
  },
  {
    title: 'Wybierz nick i hasło do GorkaAPI',
    body: 'Jedno konto do wszystkich szkolnych aplikacji.',
  },
  {
    title: 'Wracasz tutaj zalogowany',
    body: 'Konto w grze robi się samo. Grasz od razu.',
  },
]

/**
 * /register: why have an account, why the school mail, and one big button
 * that starts the GorkaAPI flow on its sign-up screen (`screen=register`).
 *
 * New accounts are GorkaAPI accounts (approved decision 5). The classic
 * password form only appears when the deploy sets CLASSIC_REGISTRATION=on,
 * folded away under "Nie mam szkolnego maila".
 *
 * An invite (`?ref=` or /register/referral/<code>) is stored in this browser
 * as soon as the page opens, so it still counts if the player wanders off to
 * /login and signs up from there, and it is handed to the start route, which
 * parks it in an httpOnly cookie for the callback to credit.
 */
export function RegisterIntro({ gorkaApiEnabled, helpUrl, classicEnabled, referral }: RegisterIntroProps) {
  const router = useRouter()
  const [classicOpen, setClassicOpen] = useState(!gorkaApiEnabled)
  const [emailTaken, setEmailTaken] = useState(false)

  useEffect(() => {
    if (referral) storeReferral(referral.code)
  }, [referral])

  /**
   * A toast for most failures, and a short explanation for `email_taken`,
   * which is the one a new player can actually do something about. A failure
   * after a full-page flow (a phone, a blocked popup) lands on /login with the
   * code instead, and the login screen explains it there.
   */
  const onGorkaApiResult = useCallback(
    (result: GorkaApiPopupResult) => {
      if (result.status === 'ok') {
        router.push('/home')
        router.refresh()
        return
      }
      if (result.code === 'email_taken') {
        setEmailTaken(true)
        return
      }
      toast.error(gorkaApiErrorMessage(result.code))
    },
    [router],
  )

  return (
    <AuthCard
      label={referral ? 'Zaproszenie' : 'Nowy na Górce'}
      tone="lime"
      blob="blobCelebrate"
      blobClassName="-top-12 right-1 w-[76px] sm:-top-[3.75rem] sm:w-[100px]"
      tilt="rotate-[0.5deg]"
    >
      <div className="flex flex-col gap-1.5">
        <AuthHeading tone="lime">Załóż konto</AuthHeading>
        <AuthText>Szkolnym mailem, przez GorkaAPI. Minuta roboty, a postępy zostają na zawsze.</AuthText>
      </div>

      {referral && (
        <AuthBanner tone="lime" icon={<GGIcon group="fun" name="gift" size={28} />}>
          <span className="block">
            Zaprasza Cię <strong className="underline decoration-wavy">{referral.name}</strong>. Zagraj
            10 gier albo godzinę, a oboje dostaniecie nagrodę.
          </span>
          <span className="mt-2 flex flex-wrap items-center gap-2">
            <RewardChip art="coin" bg="var(--gg-yellow)">+50 monet</RewardChip>
            <RewardChip art="gem" bg="var(--gg-cyan)">+10 gemów</RewardChip>
          </span>
        </AuthBanner>
      )}

      <section aria-labelledby="perks" className="flex flex-col gap-2.5">
        <AuthSubheading>
          <span id="perks">Co daje konto</span>
        </AuthSubheading>
        <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3">
          {PERKS.map((perk, i) => (
            <li
              key={perk.label}
              className="gg-auth-pop flex min-h-11 items-center gap-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1.5 shadow-[2px_2px_0_var(--gg-shadow)]"
              style={{ ['--i' as string]: i, rotate: i % 2 === 0 ? '-0.8deg' : '0.8deg' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ggIcon(perk.icon[0], perk.icon[1])}
                alt=""
                aria-hidden
                draggable={false}
                className="w-6 flex-none"
              />
              <span className="font-ui text-[13px] font-bold leading-tight text-[var(--gg-ink)]">
                {perk.label}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {gorkaApiEnabled ? (
        <>
          <section aria-labelledby="how" className="flex flex-col gap-2.5">
            <AuthSubheading>
              <span id="how">Jak to działa</span>
            </AuthSubheading>
            <AuthSteps steps={STEPS} />
          </section>

          {emailTaken && <EmailTakenHelp />}

          <div className="flex flex-col gap-1">
            <GorkaApiButton
              intent="login"
              screen="register"
              referralCode={referral?.code ?? null}
              returnTo="/home"
              onResult={onGorkaApiResult}
              label="Załóż konto szkolnym mailem"
              sublabel="Masz już konto GorkaAPI? Ten sam przycisk."
              size="lg"
              block
            />
            {helpUrl && <WizardLink href={helpUrl} />}
          </div>

          <details className="group border-2 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-1">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-ui text-[14px] font-bold text-[var(--gg-ink)] [&::-webkit-details-marker]:hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('object', 'backpack')} alt="" aria-hidden draggable={false} className="w-6" />
              <span className="flex-1">Dlaczego szkolny mail?</span>
              <span aria-hidden className="font-mono text-[13px] text-[var(--gg-meta)] group-open:rotate-180">
                ▾
              </span>
            </summary>
            <ul className="m-0 flex list-disc flex-col gap-1.5 pb-3 pl-5 pt-1 font-ui text-[14px] leading-snug text-[var(--gg-muted)]">
              <li>To dowód, że jesteś z Górki. Grają tylko nasi, więc ranking jest uczciwy.</li>
              <li>Nie wymyślasz kolejnego hasła. Logujesz się tym samym kontem co w innych szkolnych aplikacjach.</li>
              <li>Gra nie widzi żadnego hasła. Od GorkaAPI dostaje tylko nick, imię i nazwisko, klasę i adres.</li>
            </ul>
          </details>
        </>
      ) : (
        <AuthBanner tone="yellow" icon={<GGIcon group="fun" name="hourglass" size={26} />}>
          Zakładanie kont szkolnym mailem jest teraz wyłączone.{' '}
          {classicEnabled ? 'Możesz założyć konto hasłem poniżej.' : 'Zajrzyj później albo napisz do nas.'}
        </AuthBanner>
      )}

      {classicEnabled ? (
        <>
          <AuthDivider label="albo" />
          <AuthDisclosure
            open={classicOpen}
            onOpenChange={setClassicOpen}
            title="Nie mam szkolnego maila"
            icon={<GGIcon group="object" name="key" size={26} />}
          >
            <ClassicRegisterForm referralCode={referral?.code ?? null} />
          </AuthDisclosure>
        </>
      ) : (
        <AuthSwitch className="text-[13px]">
          <span>Nie masz szkolnego maila albo nie działa?</span>
          <Link
            href="/contact?kategoria=konto"
            className="inline-flex min-h-11 items-center font-ui font-bold text-[var(--gg-link)] underline decoration-wavy underline-offset-4"
          >
            Napisz do nas
          </Link>
        </AuthSwitch>
      )}

      <AuthSwitch>
        <span>Masz już konto?</span>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center font-ui text-[14px] font-bold text-[var(--gg-pink-text)] underline decoration-wavy underline-offset-4"
        >
          Zaloguj się
        </Link>
      </AuthSwitch>
    </AuthCard>
  )
}

function RewardChip({ art, bg, children }: { art: 'coin' | 'gem'; bg: string; children: React.ReactNode }) {
  return (
    <span
      className="inline-flex items-center gap-1 border-2 border-[var(--gg-edge)] px-2 py-0.5 font-mono text-[11px] font-bold tracking-[0.5px] text-[#141118]"
      style={{ background: bg }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ggArt(art)} alt="" aria-hidden draggable={false} className="w-4" />
      {children}
    </span>
  )
}
