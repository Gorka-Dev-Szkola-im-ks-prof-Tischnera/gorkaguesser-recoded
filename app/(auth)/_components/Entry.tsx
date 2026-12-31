'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { storeReferral } from '@/features/auth/referralCode'
import { usePlayer } from '@/components/redesign/app/player'
import { BtnLink } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { AuthScreen, LOW } from './AuthScreen'
import { ClassicSignUp } from './ClassicSignUp'
import { InviteNote, NoSchoolMail, Perks, StepByStep, Steps, WhySchoolSheet, type Invite } from './FirstTime'
import { ForgotPassword } from './ForgotPassword'
import { OldAccount } from './OldAccount'
import { Quiz } from './Quiz'
import { Hello, SchoolFail, SchoolSignIn } from './SchoolSignIn'
import { useQuiz, type QuizPlace } from './useQuiz'

export interface EntryProps {
  /** this server has the school login */
  school: boolean
  /** GorkaAPI's own step-by-step help */
  helpUrl: string | null
  /** this server lets people sign up with a password */
  classic: boolean
  invite: Invite | null
  places: QuizPlace[]
  /** a checked path of this site */
  returnTo: string
  /** what went wrong at GorkaAPI, after a sign-in that took over the whole tab */
  fail: string | null
  /** open the old account's form at once */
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
 * The school account comes first. The account with a password lies one tap further, and is open at once where the school login is off.
 */
export function Entry({ school, helpUrl, classic, invite, places, returnTo, fail: failAtStart, old: oldAtStart, notice }: EntryProps) {
  const { phone, height } = useLayout()
  const player = usePlayer()
  const quiz = useQuiz(places)
  const paper = paperOf(usePathname())
  const [fail, setFail] = useState(failAtStart)
  const [old, setOld] = useState(oldAtStart || !school)
  const [classicOpen, setClassicOpen] = useState(!school)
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
  // The form with five fields takes the place of everything about the school account.
  const classicOnly = paper === 'new' && classic && classicOpen
  // Forms go up, away from the keyboard, and so does an invite on a low phone, which would push the button under the edge.
  const up = (paper === 'login' && old) || classicOnly || (paper === 'new' && !!invite && height < LOW)
  // The school address has an old account: after signing in to it the next thing to do is joining the two.
  const oldReturn = fail === 'email_taken' && returnTo === '/home' ? LINKING : returnTo

  return (
    <AuthScreen
      src={quiz.src}
      turn={quiz.turn}
      wall={<Quiz {...quiz} />}
      up={phone && !player && up}
      wide={classicOnly}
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
          {paper === 'new' && school && !classicOnly && <Steps />}
          {fail && <SchoolFail code={fail} onOld={openOld} />}
          {school && !classicOnly && (
            <SchoolSignIn
              text={paper === 'new' ? 'Załóż konto szkolnym mailem' : 'Zaloguj szkolnym kontem'}
              note={paper === 'new' ? 'GorkaAPI · minuta roboty' : 'GorkaAPI · Twój szkolny mail'}
              screen={paper === 'new' ? 'register' : undefined}
              referralCode={invite?.code}
              returnTo={returnTo}
              onStart={() => setFail(null)}
              onFail={setFail}
            />
          )}
          {paper === 'new' && school && !classicOnly && helpUrl && <StepByStep url={helpUrl} />}
          {!school && (
            <p className="wp11-off">
              {paper === 'login'
                ? 'Logowanie szkolnym kontem jest teraz wyłączone. Na stare konto wejdziesz nickiem i hasłem.'
                : `Zakładanie kont szkolnym mailem jest teraz wyłączone. ${classic ? 'Możesz założyć konto z hasłem.' : 'Zajrzyj później albo napisz do nas.'}`}
            </p>
          )}
          {paper === 'login' ? (
            <>
              <div className="or" aria-hidden><span>albo</span></div>
              <div className="lalt"><BtnLink href="/home" tone="y">Graj jako gość</BtnLink></div>
              <Fold name="Mam stare konto na hasło" open={old} onFlip={() => { setTyping(!old); setOld(!old) }} />
              {old && <OldAccount returnTo={oldReturn} notice={notice} focus={focus} reveal={typing && phone} onForgot={() => go('reset', true)} />}
            </>
          ) : (
            <>
              {!classicOnly && <Perks />}
              {classic && <Fold name="Nie mam szkolnego maila" open={classicOpen} onFlip={() => setClassicOpen(!classicOpen)} />}
              {classicOnly ? <ClassicSignUp referralCode={invite?.code ?? null} /> : <NoSchoolMail classic={classic} onWhy={() => setWhy(true)} />}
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
