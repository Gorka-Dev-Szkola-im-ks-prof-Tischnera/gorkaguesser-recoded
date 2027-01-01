'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { storeReferral } from '@/features/auth/referralCode'
import { usePlayer } from '@/components/redesign/app/player'
import { BtnLink } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { AuthScreen, LOW } from './AuthScreen'
import { InviteNote, Perks, StepByStep, Steps, WhySchool, WhySchoolSheet, type Invite } from './FirstTime'
import { ForgotPassword } from './ForgotPassword'
import { PasswordSignIn } from './PasswordSignIn'
import { Quiz } from './Quiz'
import { Hello, SchoolFail, SchoolSignIn } from './SchoolSignIn'
import { SignUp } from './SignUp'
import { useQuiz, type QuizPlace } from './useQuiz'

export interface EntryProps {
  /** this server has the school login */
  school: boolean
  /** GorkaAPI's own step-by-step help */
  helpUrl: string | null
  /** this server makes accounts with a nick, an e-mail and a password */
  classic: boolean
  /** for the Cloudflare check on that form */
  siteKey: string | null
  invite: Invite | null
  places: QuizPlace[]
  /** a checked path of this site */
  returnTo: string
  /** what went wrong at GorkaAPI, after a sign-in that took over the whole tab */
  fail: string | null
  /** open the form with a password at once */
  old: boolean
  /** a good word above that form */
  notice?: string
}

type Paper = 'login' | 'new' | 'reset'
const PATH: Record<Paper, string> = { login: '/login', new: '/register', reset: '/forgot-password' }
const TITLE: Record<Paper, string> = { login: 'Zaloguj się', new: 'Załóż konto', reset: 'Nie pamiętam hasła' }
const TABS = [['login', 'Logowanie'], ['new', 'Pierwszy raz']] as const
/** where an old account is joined with the school one (components/settings/SchoolAccount.tsx) */
const LINKING = '/profile?tab=ustawienia'

const paperOf = (path: string): Paper => (path.startsWith(PATH.new) ? 'new' : path.startsWith(PATH.reset) ? 'reset' : 'login')

/**
 * /login, /register and /forgot-password: one screen, three papers. A tab changes the address without loading anything, so the round on
 * the wall goes on and "wstecz" still works; opened directly, each address starts on its own paper.
 *
 * Whoever has an account sees the school login first and the form with a password one tap further. Whoever is here for the first time
 * sees three fields, and the school account under them.
 */
export function Entry({ school, helpUrl, classic, siteKey, invite, places, returnTo, fail: failAtStart, old: oldAtStart, notice }: EntryProps) {
  const { phone, height } = useLayout()
  const player = usePlayer()
  const quiz = useQuiz(places)
  const paper = paperOf(usePathname())
  const [fail, setFail] = useState(failAtStart)
  const [old, setOld] = useState(oldAtStart || !school)
  const [why, setWhy] = useState(false)
  // After a tap the keyboard of a computer goes on in the new form. A phone would push its own over half of the screen.
  const [typing, setTyping] = useState(false)
  const tabs = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (invite) storeReferral(invite.code)
  }, [invite])

  useEffect(() => {
    document.title = `${TITLE[paper]} · GórkaGuesser`
  }, [paper])

  const go = (to: Paper, type = false) => {
    setTyping(type)
    if (to === paper) return
    const query = returnTo === '/home' ? '' : `?callbackUrl=${encodeURIComponent(returnTo)}`
    window.history.pushState(null, '', PATH[to] + query)
  }
  const openOld = () => {
    setOld(true)
    go('login', true)
  }
  const arrows = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const next = paper === 'login' ? 1 : 0
    go(TABS[next][0])
    ;(tabs.current?.children[next] as HTMLElement | undefined)?.focus()
  }

  const focus = typing && !phone
  const form = paper === 'new' && classic
  // Forms go up, away from the keyboard, and so does an invite on a low phone, which would push the button under the edge.
  const up = (paper === 'login' && old) || form || (paper === 'new' && !!invite && height < LOW)
  // The school address has an old account: after signing in to it the next thing to do is joining the two.
  const oldReturn = fail === 'email_taken' && returnTo === '/home' ? LINKING : returnTo

  return (
    <AuthScreen
      src={quiz.src}
      turn={quiz.turn}
      wall={<Quiz {...quiz} />}
      up={phone && !player && up}
      form={form || (paper === 'login' && old)}
      overlay={why && <WhySchoolSheet onClose={() => setWhy(false)} />}
    >
      <h1 className="sr-only">{TITLE[paper]}</h1>
      {paper === 'reset' ? (
        <ForgotPassword focus={focus} onBack={openOld} />
      ) : player ? (
        <>
          <Hello name={player.displayName} avatarUrl={player.avatarUrl} to={returnTo} />
          <button type="button" className="lnk wp11-mid" onClick={() => signOut({ redirectTo: '/login' })}>To nie ja, wyloguj</button>
        </>
      ) : (
        <>
          <div ref={tabs} className="seg two" role="tablist" aria-label="Logowanie albo pierwszy raz" onKeyDown={arrows}>
            {TABS.map(([id, name]) => (
              <button key={id} type="button" role="tab" className={paper === id ? 'on' : ''} aria-selected={paper === id} tabIndex={paper === id ? 0 : -1} data-sfx="tab" onClick={() => go(id)}>{name}</button>
            ))}
          </div>
          {paper === 'new' && invite && <InviteNote invite={invite} />}
          {form && <SignUp siteKey={siteKey} referralCode={invite?.code ?? null} returnTo={returnTo} />}
          {form && school && <div className="or" aria-hidden><span>albo szkolnym kontem</span></div>}
          {paper === 'new' && school && !form && <Steps />}
          {fail && <SchoolFail code={fail} onOld={openOld} />}
          {school && (
            <SchoolSignIn
              text={form ? 'Mam szkolny mail' : paper === 'new' ? 'Załóż konto szkolnym mailem' : 'Zaloguj szkolnym kontem'}
              note={form ? 'GorkaAPI · od razu z Twoją klasą' : paper === 'new' ? 'GorkaAPI · minuta roboty' : 'GorkaAPI · Twój szkolny mail'}
              screen={paper === 'new' ? 'register' : undefined}
              referralCode={invite?.code}
              returnTo={returnTo}
              onStart={() => setFail(null)}
              onFail={setFail}
            />
          )}
          {paper === 'new' && school && !form && helpUrl && <StepByStep url={helpUrl} />}
          {!school && !form && (
            <p className="wp11-off">
              {paper === 'login'
                ? 'Logowanie szkolnym kontem jest teraz wyłączone. Na konto z hasłem wejdziesz jak zawsze.'
                : 'Zakładanie kont jest teraz wyłączone. Zajrzyj później albo napisz do nas.'}
            </p>
          )}
          {paper === 'login' ? (
            <>
              <div className="or" aria-hidden><span>albo</span></div>
              <div className="lalt"><BtnLink href="/home" tone="y">Graj jako gość</BtnLink></div>
              <Fold name="Mam konto na hasło" open={old} onFlip={() => { setTyping(!old); setOld(!old) }} />
              {old && <PasswordSignIn returnTo={oldReturn} notice={notice} focus={focus} reveal={typing && phone} onForgot={() => go('reset', true)} />}
            </>
          ) : (
            <>
              {!form && <Perks />}
              {school && <WhySchool classic={classic} onWhy={() => setWhy(true)} />}
            </>
          )}
        </>
      )}
    </AuthScreen>
  )
}

/** Something few people need, folded away under its name. */
function Fold({ name, open, onFlip }: { name: string; open: boolean; onFlip: () => void }) {
  return (
    <button type="button" className={`lfold ${open ? 'on' : ''}`} aria-expanded={open} data-sfx="tab" onClick={onFlip}>
      <span aria-hidden className="ic j-lock" />
      <span className="gg-grow">{name}</span>
      <i aria-hidden />
    </button>
  )
}
