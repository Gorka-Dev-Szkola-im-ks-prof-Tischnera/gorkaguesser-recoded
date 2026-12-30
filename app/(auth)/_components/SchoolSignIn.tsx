'use client'

/* eslint-disable @next/next/no-img-element -- a 40 px avatar */
import { useRef, useState } from 'react'
import Link from 'next/link'
import { gorkaApiErrorMessage } from '@/features/auth/gorkaapi/messages'
import { useGorkaApiPopup } from '@/features/auth/gorkaapi/useGorkaApiPopup'
import { faceOf } from '@/lib/redesign/faces'
import { sfx } from '@/lib/redesign/sfx'

/** How long "Siema" stands there before the game opens by itself. */
const HELLO_MS = 1100

/** Signed in: the way into the game. A full load, because every number on the next page belongs to somebody else now. */
export function Hello({ name, avatarUrl, to }: { name: string; avatarUrl: string | null; to: string }) {
  return (
    <div className="gapiw">
      <a className="gapi in" href={to}>
        <img className="face" src={faceOf(avatarUrl, name)} alt="" />
        <span><b>{name ? `Siema, ${name}!` : 'Siema!'}</b><small>Zalogowano. Wejdź do gry</small></span>
      </a>
    </div>
  )
}

/**
 * The school account: press, wait for the GorkaAPI window, in. The same button as components/redesign/app/GorkaButton.tsx, but what goes
 * wrong stays on the page (`onFail`) instead of passing by on a strip, because here it is the thing somebody has to read.
 * On a phone the whole tab goes to GorkaAPI, and a failure comes back as `?gorkaapi=<code>`.
 */
export function SchoolSignIn({
  text,
  note,
  screen,
  referralCode,
  returnTo,
  onStart,
  onFail,
}: {
  text: string
  note: string
  screen?: 'register'
  referralCode?: string | null
  returnTo: string
  onStart: () => void
  onFail: (code: string) => void
}) {
  const [who, setWho] = useState<{ name: string; avatarUrl: string | null } | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  // The button goes away while the window is open and "Anuluj" stands there instead. Whoever came by keyboard finds the button again afterwards.
  const back = () => requestAnimationFrame(() => button.current?.focus())
  const { pending, start, cancel } = useGorkaApiPopup({
    intent: 'login',
    returnTo,
    screen,
    referralCode,
    onResult: (result) => {
      if (result.status !== 'ok') {
        onFail(result.code ?? 'unknown')
        back()
        return
      }
      sfx.play('friend')
      setWho({ name: '', avatarUrl: null })
      fetch('/api/profile', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((p) => p && setWho({ name: String(p.displayName || p.username || ''), avatarUrl: p.avatarUrl ?? null }))
        .catch(() => {})
      setTimeout(() => window.location.assign(returnTo), HELLO_MS)
    },
  })

  if (who) return <Hello {...who} to={returnTo} />
  if (pending) {
    return (
      <div className="gapiw">
        <div className="gapi wait" role="status"><span aria-hidden className="gspin" /><span><b>Czekam na GorkaAPI…</b><small>Dokończ logowanie w okienku</small></span></div>
        <button type="button" className="lnk wp11-mid" autoFocus onClick={() => { cancel(); back() }}>Anuluj</button>
      </div>
    )
  }
  return (
    <div className="gapiw">
      {/* `start` opens the window, so nothing may come between the click and the call */}
      <button type="button" ref={button} className="gapi" onClick={() => { start(); onStart() }}><span aria-hidden className="ic j-gm" /><span><b>{text}</b><small>{note}</small></span></button>
    </div>
  )
}

/** Why GorkaAPI did not let somebody in, and what to do about it. */
export function SchoolFail({ code, onOld }: { code: string; onOld: () => void }) {
  if (code === 'email_taken') {
    return (
      <div className="lfail" role="alert">
        <b>Ten szkolny mail ma już konto</b>
        <p>Zrobione kiedyś na hasło. Zaloguj się na nie nickiem i hasłem, a potem połącz je ze szkolnym w Ustawieniach. Postępy zostają.</p>
        <div className="wp11-ways">
          <button type="button" className="lnk" onClick={onOld}>Mam stare konto</button>
          <Link className="lnk" href="/contact?kategoria=konto">To nie moje konto</Link>
        </div>
      </div>
    )
  }
  return (
    <div className="lfail" role="alert">
      <b>{code === 'access_denied' ? 'Logowanie przerwane' : 'Nie udało się zalogować'}</b>
      <p>{gorkaApiErrorMessage(code)}</p>
      {code === 'banned' && <Link className="lnk" href="/contact?kategoria=konto">Napisz odwołanie</Link>}
    </div>
  )
}
